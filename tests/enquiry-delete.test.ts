import assert from "node:assert/strict";
import test from "node:test";

import { createDeleteEnquiryHandler } from "@/server/services/delete-enquiry";

const enquiryId = "9e8957ac-63cf-4fc7-8b62-ae1d06d4d7ac";
const otherEnquiryId = "6a51896a-642f-4fa2-a73f-fc86fab82048";

function createHandler({
  admin = { role: "ADMIN" },
  ids = [enquiryId, otherEnquiryId],
  failToDelete = false,
}: {
  admin?: { role: string } | null;
  ids?: string[];
  failToDelete?: boolean;
} = {}) {
  const remainingIds = new Set(ids);
  const deletedIds: string[] = [];
  const errors: unknown[] = [];
  const handler = createDeleteEnquiryHandler({
    getCurrentAdmin: async () => admin,
    deleteQuoteRequestById: async (id) => {
      if (failToDelete) throw new Error("database credentials or internals");
      if (!remainingIds.has(id)) return false;
      remainingIds.delete(id);
      deletedIds.push(id);
      return true;
    },
    logError: (error) => errors.push(error),
  });

  return { handler, remainingIds, deletedIds, errors };
}

test("admin deletion removes only the requested enquiry", async () => {
  const { handler, remainingIds, deletedIds } = createHandler();

  const result = await handler(enquiryId);

  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { success: true });
  assert.deepEqual(deletedIds, [enquiryId]);
  assert.deepEqual([...remainingIds], [otherEnquiryId]);
});

test("unauthenticated deletion is rejected", async () => {
  const { handler, remainingIds } = createHandler({ admin: null });

  const result = await handler(enquiryId);

  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { success: false, error: "Authentication required" });
  assert.equal(remainingIds.size, 2);
});

test("non-admin deletion is rejected", async () => {
  const { handler, remainingIds } = createHandler({ admin: { role: "CUSTOMER" } });

  const result = await handler(enquiryId);

  assert.equal(result.status, 403);
  assert.deepEqual(result.body, {
    success: false,
    error: "Administrator access required",
  });
  assert.equal(remainingIds.size, 2);
});

test("invalid enquiry IDs are rejected", async () => {
  const { handler, remainingIds } = createHandler();

  const result = await handler("not-a-uuid");

  assert.equal(result.status, 400);
  assert.deepEqual(result.body, { success: false, error: "Invalid enquiry ID" });
  assert.equal(remainingIds.size, 2);
});

test("non-existent enquiries return 404", async () => {
  const { handler, remainingIds } = createHandler();

  const result = await handler("a7a5a9a9-53e1-4f66-886b-022b2b4d7152");

  assert.equal(result.status, 404);
  assert.deepEqual(result.body, { success: false, error: "Enquiry not found" });
  assert.equal(remainingIds.size, 2);
});

test("database failures return a generic server error", async () => {
  const { handler, remainingIds, errors } = createHandler({ failToDelete: true });

  const result = await handler(enquiryId);

  assert.equal(result.status, 500);
  assert.deepEqual(result.body, { success: false, error: "Unexpected server error" });
  assert.equal(JSON.stringify(result.body).includes("credentials"), false);
  assert.equal(remainingIds.size, 2);
  assert.equal(errors.length, 1);
});
