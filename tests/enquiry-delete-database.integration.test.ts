import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";

import { eq, inArray, sql } from "drizzle-orm";

import { createDeleteEnquiryHandler } from "@/server/services/delete-enquiry";

const integrationEnabled = process.env.ENQUIRY_DB_INTEGRATION === "run";
const expectedProjectRef = "ocbxudldjtpxzdfzmkyp";
const expectedPoolerHost = "aws-0-ap-northeast-1.pooler.supabase.com";
const expectedDatabase = "postgres";

test(
  "admin enquiry deletion cascades in the verified Supabase database",
  { skip: integrationEnabled ? false : "Set ENQUIRY_DB_INTEGRATION=run to opt in." },
  async (t) => {
    const databaseUrl = process.env.DATABASE_URL;
    const directDatabaseUrl = process.env.DIRECT_DATABASE_URL;
    assert.ok(
      databaseUrl,
      "DATABASE_URL is required for the database integration test.",
    );
    assert.ok(
      directDatabaseUrl,
      "DIRECT_DATABASE_URL is required to verify the Supabase project.",
    );

    const runtimeTarget = new URL(databaseUrl);
    const directTarget = new URL(directDatabaseUrl);
    assert.equal(runtimeTarget.protocol, "postgresql:");
    assert.equal(runtimeTarget.hostname, expectedPoolerHost);
    assert.equal(runtimeTarget.port, "6543");
    assert.equal(runtimeTarget.pathname, `/${expectedDatabase}`);
    assert.equal(runtimeTarget.username.split(".")[1], expectedProjectRef);
    assert.equal(directTarget.hostname, `db.${expectedProjectRef}.supabase.co`);
    assert.equal(directTarget.port, "5432");
    assert.equal(directTarget.pathname, `/${expectedDatabase}`);

    console.log("Verified integration database target");

    const [{ db }, schema] = await Promise.all([import("@/db"), import("@/db/schema")]);
    const { quoteRequestItems, quoteRequestNotifications, quoteRequests } = schema;
    const { deleteQuoteRequestById } = await import("@/server/repositories/enquiries");

    const targetId = randomUUID();
    const unrelatedId = randomUUID();
    const nonexistentId = randomUUID();
    const fixtureIds = [targetId, unrelatedId];
    const createdIds: string[] = [];

    t.after(async () => {
      try {
        if (createdIds.length > 0) {
          await db.delete(quoteRequests).where(inArray(quoteRequests.id, createdIds));

          const [remainingRequests, remainingItems, remainingNotifications] =
            await Promise.all([
              db
                .select({ id: quoteRequests.id })
                .from(quoteRequests)
                .where(inArray(quoteRequests.id, createdIds)),
              db
                .select({ id: quoteRequestItems.id })
                .from(quoteRequestItems)
                .where(inArray(quoteRequestItems.quoteRequestId, createdIds)),
              db
                .select({ id: quoteRequestNotifications.id })
                .from(quoteRequestNotifications)
                .where(inArray(quoteRequestNotifications.quoteRequestId, createdIds)),
            ]);

          assert.deepEqual(
            remainingRequests,
            [],
            "Created enquiry fixtures remain after cleanup.",
          );
          assert.deepEqual(
            remainingItems,
            [],
            "Created item fixtures remain after cleanup.",
          );
          assert.deepEqual(
            remainingNotifications,
            [],
            "Created notification fixtures remain after cleanup.",
          );
          console.log(
            `Cleanup verified for ${createdIds.length} test enquiry fixtures.`,
          );
        }
      } finally {
        await db.$client.end({ timeout: 5 });
      }
    });

    const collisions = await db
      .select({ id: quoteRequests.id })
      .from(quoteRequests)
      .where(inArray(quoteRequests.id, fixtureIds));
    assert.deepEqual(
      collisions,
      [],
      "Generated fixture UUID already exists; refusing to modify it.",
    );

    const runLabel = randomUUID();
    await db.transaction(async (transaction) => {
      await transaction.insert(quoteRequests).values([
        {
          id: targetId,
          referenceNumber: `DB-TEST-${runLabel}-TARGET`,
          customerName: `INTEGRATION TEST ONLY ${runLabel}`,
          customerEmail: `enquiry-db-test+${runLabel}@example.invalid`,
          customerPhone: `TEST-${runLabel}`,
          source: "CONTACT",
        },
        {
          id: unrelatedId,
          referenceNumber: `DB-TEST-${runLabel}-UNRELATED`,
          customerName: `INTEGRATION TEST ONLY ${runLabel}`,
          customerEmail: `enquiry-db-test+unrelated-${runLabel}@example.invalid`,
          customerPhone: `TEST-UNRELATED-${runLabel}`,
          source: "CONTACT",
        },
      ]);

      await transaction.insert(quoteRequestItems).values([
        {
          quoteRequestId: targetId,
          productNameSnapshot: `INTEGRATION TEST ITEM ${runLabel}`,
        },
        {
          quoteRequestId: unrelatedId,
          productNameSnapshot: `INTEGRATION TEST UNRELATED ITEM ${runLabel}`,
        },
      ]);

      await transaction.insert(quoteRequestNotifications).values([
        {
          quoteRequestId: targetId,
          channel: "EMAIL",
          status: "SENT",
          payloadJson: JSON.stringify({ testRun: runLabel, record: "target" }),
        },
        {
          quoteRequestId: unrelatedId,
          channel: "EMAIL",
          status: "FAILED",
          payloadJson: JSON.stringify({ testRun: runLabel, record: "unrelated" }),
        },
      ]);
    });
    createdIds.push(...fixtureIds);

    await t.test(
      "deletes exactly the selected enquiry through the repository",
      async () => {
        assert.equal(await deleteQuoteRequestById(targetId), true);

        const remainingRequests = await db
          .select({ id: quoteRequests.id })
          .from(quoteRequests)
          .where(inArray(quoteRequests.id, fixtureIds));
        assert.deepEqual(remainingRequests, [{ id: unrelatedId }]);
      },
    );

    await t.test(
      "cascades to that enquiry's items and notification history only",
      async () => {
        const [
          targetItems,
          targetNotifications,
          unrelatedItems,
          unrelatedNotifications,
        ] = await Promise.all([
          db
            .select({ id: quoteRequestItems.id })
            .from(quoteRequestItems)
            .where(eq(quoteRequestItems.quoteRequestId, targetId)),
          db
            .select({ id: quoteRequestNotifications.id })
            .from(quoteRequestNotifications)
            .where(eq(quoteRequestNotifications.quoteRequestId, targetId)),
          db
            .select({ id: quoteRequestItems.id })
            .from(quoteRequestItems)
            .where(eq(quoteRequestItems.quoteRequestId, unrelatedId)),
          db
            .select({ id: quoteRequestNotifications.id })
            .from(quoteRequestNotifications)
            .where(eq(quoteRequestNotifications.quoteRequestId, unrelatedId)),
        ]);

        assert.deepEqual(targetItems, []);
        assert.deepEqual(targetNotifications, []);
        assert.equal(unrelatedItems.length, 1);
        assert.equal(unrelatedNotifications.length, 1);
      },
    );

    await t.test(
      "missing and repeated deletions do not affect unrelated data",
      async () => {
        assert.equal(await deleteQuoteRequestById(nonexistentId), false);
        assert.equal(await deleteQuoteRequestById(targetId), false);

        const [remainingRequests, unrelatedItems, unrelatedNotifications] =
          await Promise.all([
            db
              .select({ id: quoteRequests.id })
              .from(quoteRequests)
              .where(inArray(quoteRequests.id, fixtureIds)),
            db
              .select({ id: quoteRequestItems.id })
              .from(quoteRequestItems)
              .where(eq(quoteRequestItems.quoteRequestId, unrelatedId)),
            db
              .select({ id: quoteRequestNotifications.id })
              .from(quoteRequestNotifications)
              .where(eq(quoteRequestNotifications.quoteRequestId, unrelatedId)),
          ]);

        assert.deepEqual(remainingRequests, [{ id: unrelatedId }]);
        assert.equal(unrelatedItems.length, 1);
        assert.equal(unrelatedNotifications.length, 1);
      },
    );

    await t.test(
      "service returns a generic error for a PostgreSQL failure",
      async () => {
        const loggedErrors: unknown[] = [];
        const handler = createDeleteEnquiryHandler({
          getCurrentAdmin: async () => ({ role: "ADMIN" }),
          deleteQuoteRequestById: async () => {
            await db.execute(sql`SELECT 1 / 0`);
            return true;
          },
          logError: (error) => loggedErrors.push(error),
        });

        const result = await handler(randomUUID());

        assert.equal(result.status, 500);
        assert.deepEqual(result.body, {
          success: false,
          error: "Unexpected server error",
        });
        assert.equal(loggedErrors.length, 1);
        assert.equal(loggedErrors[0] instanceof Error, true);

        const unrelatedRequest = await db
          .select({ id: quoteRequests.id })
          .from(quoteRequests)
          .where(eq(quoteRequests.id, unrelatedId));
        assert.deepEqual(unrelatedRequest, [{ id: unrelatedId }]);
      },
    );
  },
);
