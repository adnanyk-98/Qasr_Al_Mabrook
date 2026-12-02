import assert from "node:assert/strict";
import test from "node:test";
import Module, { createRequire } from "node:module";

type DeleteRoute = {
  DELETE: (
    request: Request,
    context: { params: Promise<{ id: string }> },
  ) => Promise<Response>;
};

const routeRequire = createRequire(import.meta.url);
const authModulePath = routeRequire.resolve("@/server/services/admin-auth");
const repositoryModulePath = routeRequire.resolve("@/server/repositories/enquiries");
const routeModulePath = routeRequire.resolve(
  "../src/app/api/admin/enquiries/[id]/route",
);
const previousAuthModule = routeRequire.cache[authModulePath];
const previousRepositoryModule = routeRequire.cache[repositoryModulePath];
const previousRouteModule = routeRequire.cache[routeModulePath];

const enquiryId = "9e8957ac-63cf-4fc7-8b62-ae1d06d4d7ac";

let currentAdmin: { role: string } | null = { role: "ADMIN" };
let deletionResult = true;
let deletionFailure: Error | null = null;
let deletedIds: string[] = [];

const authModule = new Module(authModulePath);
authModule.filename = authModulePath;
authModule.loaded = true;
authModule.exports = {
  getCurrentAdmin: async () => currentAdmin,
};
routeRequire.cache[authModulePath] = authModule;

const repositoryModule = new Module(repositoryModulePath);
repositoryModule.filename = repositoryModulePath;
repositoryModule.loaded = true;
repositoryModule.exports = {
  deleteQuoteRequestById: async (id: string) => {
    deletedIds.push(id);
    if (deletionFailure) throw deletionFailure;
    return deletionResult;
  },
};
routeRequire.cache[repositoryModulePath] = repositoryModule;

const { DELETE } = routeRequire(routeModulePath) as DeleteRoute;

test.beforeEach(() => {
  currentAdmin = { role: "ADMIN" };
  deletionResult = true;
  deletionFailure = null;
  deletedIds = [];
});

test.after(() => {
  if (previousAuthModule) routeRequire.cache[authModulePath] = previousAuthModule;
  else delete routeRequire.cache[authModulePath];

  if (previousRepositoryModule) {
    routeRequire.cache[repositoryModulePath] = previousRepositoryModule;
  } else {
    delete routeRequire.cache[repositoryModulePath];
  }

  if (previousRouteModule) routeRequire.cache[routeModulePath] = previousRouteModule;
  else delete routeRequire.cache[routeModulePath];
});

async function callDelete(id: string) {
  return DELETE(
    new Request(`http://localhost/api/admin/enquiries/${id}`, { method: "DELETE" }),
    {
      params: Promise.resolve({ id }),
    },
  );
}

test("DELETE route returns 200 and forwards the ID for an ADMIN", async () => {
  const response = await callDelete(enquiryId);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.deepEqual(deletedIds, [enquiryId]);
});

test("DELETE route returns 200 for a SUPER_ADMIN", async () => {
  currentAdmin = { role: "SUPER_ADMIN" };

  const response = await callDelete(enquiryId);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.deepEqual(deletedIds, [enquiryId]);
});

test("DELETE route returns 401 without an admin session and does not delete", async () => {
  currentAdmin = null;

  const response = await callDelete(enquiryId);

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    success: false,
    error: "Authentication required",
  });
  assert.deepEqual(deletedIds, []);
});

test("DELETE route returns 403 for a non-admin user and does not delete", async () => {
  currentAdmin = { role: "CUSTOMER" };

  const response = await callDelete(enquiryId);

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), {
    success: false,
    error: "Administrator access required",
  });
  assert.deepEqual(deletedIds, []);
});

test("DELETE route returns 400 for an invalid UUID without deleting", async () => {
  const response = await callDelete("not-a-uuid");

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    success: false,
    error: "Invalid enquiry ID",
  });
  assert.deepEqual(deletedIds, []);
});

test("DELETE route returns 404 when the repository finds no enquiry", async () => {
  deletionResult = false;

  const response = await callDelete(enquiryId);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    error: "Enquiry not found",
  });
  assert.deepEqual(deletedIds, [enquiryId]);
});

test("DELETE route returns a generic 500 response when deletion fails", async () => {
  deletionFailure = new Error("simulated database failure");

  const originalConsoleError = console.error;
  const loggedErrors: unknown[][] = [];
  console.error = (...args: unknown[]) => loggedErrors.push(args);
  let response: Response;
  let body: unknown;
  try {
    response = await callDelete(enquiryId);
    body = await response.json();
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.status, 500);
  assert.deepEqual(body, {
    success: false,
    error: "Unexpected server error",
  });
  assert.equal(JSON.stringify(body).includes("simulated database failure"), false);
  assert.equal(loggedErrors.length, 1);
  assert.deepEqual(loggedErrors[0], ["Failed to delete enquiry", deletionFailure]);
  assert.deepEqual(deletedIds, [enquiryId]);
});
