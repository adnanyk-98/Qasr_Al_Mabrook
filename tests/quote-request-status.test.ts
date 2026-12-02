import assert from "node:assert/strict";
import test from "node:test";

import { createQuoteRequestStatusUpdater } from "@/server/services/quote-request-status";

const validId = "9e8957ac-63cf-4fc7-8b62-ae1d06d4d7ac";

function createUpdater() {
  const calls: Array<{ id: string; status: string }> = [];
  let authCalls = 0;
  const update = createQuoteRequestStatusUpdater({
    requireAdminSession: async () => {
      authCalls += 1;
    },
    updateStatus: async (id, status) => {
      calls.push({ id, status });
      return {};
    },
  });

  return { update, calls, getAuthCalls: () => authCalls };
}

test("invalid enquiry ID is rejected before repository update", async () => {
  const { update, calls, getAuthCalls } = createUpdater();

  assert.deepEqual(await update("not-a-uuid", "RESPONDED"), {
    ok: false,
    error: "Invalid enquiry ID",
  });
  assert.equal(getAuthCalls(), 1);
  assert.deepEqual(calls, []);
});

test("invalid enquiry status is rejected before repository update", async () => {
  const { update, calls, getAuthCalls } = createUpdater();

  assert.deepEqual(await update(validId, "UNRECOGNIZED"), {
    ok: false,
    error: "Invalid enquiry status",
  });
  assert.equal(getAuthCalls(), 1);
  assert.deepEqual(calls, []);
});

test("valid enquiry ID and status update successfully", async () => {
  const { update, calls, getAuthCalls } = createUpdater();

  assert.deepEqual(await update(validId, "RESPONDED"), { ok: true });
  assert.equal(getAuthCalls(), 1);
  assert.deepEqual(calls, [{ id: validId, status: "RESPONDED" }]);
});
