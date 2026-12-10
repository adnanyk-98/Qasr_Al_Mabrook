import assert from "node:assert/strict";
import test from "node:test";
import Module, { createRequire } from "node:module";

type PosterRoute = {
  PUT: (request: Request) => Promise<Response>;
};

const routeRequire = createRequire(import.meta.url);
const authModulePath = routeRequire.resolve("@/server/services/admin-auth");
const repositoryModulePath = routeRequire.resolve(
  "@/server/repositories/catalog-admin",
);
const cacheModulePath = routeRequire.resolve("@/lib/public-cache");
const routeModulePath = routeRequire.resolve(
  "../src/app/api/admin/homepage/custom-jackets-poster/route",
);
const modulePaths = [
  authModulePath,
  repositoryModulePath,
  cacheModulePath,
  routeModulePath,
];
const previousModules = new Map(
  modulePaths.map((path) => [path, routeRequire.cache[path]]),
);

let adminRole: string | null = null;
let repositoryCalls = 0;
let updatedConfiguration: Record<string, unknown> | null = null;

const authModule = new Module(authModulePath);
authModule.filename = authModulePath;
authModule.loaded = true;
authModule.exports = {
  getCurrentAdmin: async () => (adminRole ? { role: adminRole } : null),
};
routeRequire.cache[authModulePath] = authModule;

const repositoryModule = new Module(repositoryModulePath);
repositoryModule.filename = repositoryModulePath;
repositoryModule.loaded = true;
repositoryModule.exports = {
  getHomepageSectionByType: async () => {
    repositoryCalls += 1;
    return {
      id: "section-id",
      configurationJson: {
        items: [{ id: "legacy-item", titleEn: "Preserved legacy item" }],
      },
    };
  },
  updateHomepageSection: async (input: {
    configurationJson: Record<string, unknown>;
  }) => {
    updatedConfiguration = input.configurationJson;
    return { id: "section-id", configurationJson: input.configurationJson };
  },
  createHomepageSection: async () => {
    throw new Error("Unexpected section creation");
  },
};
routeRequire.cache[repositoryModulePath] = repositoryModule;

const cacheModule = new Module(cacheModulePath);
cacheModule.filename = cacheModulePath;
cacheModule.loaded = true;
cacheModule.exports = { invalidateHomepagePublicCache: async () => undefined };
routeRequire.cache[cacheModulePath] = cacheModule;

const route = routeRequire(
  "../src/app/api/admin/homepage/custom-jackets-poster/route",
) as PosterRoute;

function saveRequest(): Request {
  return new Request("http://localhost/api/admin/homepage/custom-jackets-poster", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      desktopImageUrl: "",
      mobileImageUrl: "",
      altEn: "",
      altAr: "",
      headingEn: "",
      headingAr: "",
      introEn: "",
      introAr: "",
      copyEn: "",
      copyAr: "",
      isPublished: true,
    }),
  });
}

test.beforeEach(() => {
  adminRole = null;
  repositoryCalls = 0;
  updatedConfiguration = null;
});

test.after(() => {
  for (const [path, previousModule] of previousModules) {
    if (previousModule) routeRequire.cache[path] = previousModule;
    else delete routeRequire.cache[path];
  }
});

test("poster save rejects unauthenticated and non-admin requests before database access", async () => {
  const unauthenticated = await route.PUT(saveRequest());
  assert.equal(unauthenticated.status, 401);

  adminRole = "EDITOR";
  const nonAdmin = await route.PUT(saveRequest());
  assert.equal(nonAdmin.status, 403);
  assert.equal(repositoryCalls, 0);
});

test("admin poster save preserves the existing card configuration", async () => {
  adminRole = "ADMIN";
  const response = await route.PUT(saveRequest());
  const body = (await response.json()) as { success?: boolean };

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(
    (updatedConfiguration?.items as { id: string }[]).map((item) => item.id),
    ["legacy-item"],
  );
  assert.equal(typeof updatedConfiguration?.customJacketsPoster, "object");
});
