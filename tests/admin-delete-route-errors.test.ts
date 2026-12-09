import assert from "node:assert/strict";
import test from "node:test";
import Module, { createRequire } from "node:module";

type DeleteRoute = {
  POST: (request: Request) => Promise<Response>;
};

const routeRequire = createRequire(import.meta.url);
const authModulePath = routeRequire.resolve("@/server/services/admin-auth");
const repositoryModulePath = routeRequire.resolve(
  "@/server/repositories/catalog-admin",
);
const cacheModulePath = routeRequire.resolve("@/lib/public-cache");
const routeSpecs = [
  {
    name: "category",
    bodyKey: "categoryId",
    routePath: "../src/app/api/admin/categories/delete/route",
    logMessage: "Failed to delete category",
  },
  {
    name: "product",
    bodyKey: "productId",
    routePath: "../src/app/api/admin/products/delete/route",
    logMessage: "Failed to delete product",
  },
  {
    name: "homepage",
    bodyKey: "sectionId",
    routePath: "../src/app/api/admin/homepage/delete/route",
    logMessage: "Failed to delete homepage section",
  },
] as const;
const routeModulePaths = routeSpecs.map((spec) => routeRequire.resolve(spec.routePath));
const modulePaths = [authModulePath, repositoryModulePath, cacheModulePath];
const previousModules = new Map(
  [...modulePaths, ...routeModulePaths].map((path) => [path, routeRequire.cache[path]]),
);

let failureFor: string | null = null;
const routeMocks: Record<string, DeleteRoute> = {};

const authModule = new Module(authModulePath);
authModule.filename = authModulePath;
authModule.loaded = true;
authModule.exports = { getCurrentAdmin: async () => ({ role: "ADMIN" }) };
routeRequire.cache[authModulePath] = authModule;

const repositoryExports: Record<string, (...args: unknown[]) => Promise<unknown>> = {
  getCategoryById: async () => ({ slug: "category" }),
  getProductById: async () => ({ slug: "product" }),
  getHomepageSectionById: async () => ({ sectionType: "HERO" }),
  deleteCategoryById: async () => {
    if (failureFor === "category") throw new Error("database category secret");
    return true;
  },
  deleteProductById: async () => {
    if (failureFor === "product") throw new Error("database product secret");
    return true;
  },
  deleteHomepageSectionById: async () => {
    if (failureFor === "homepage") throw new Error("database homepage secret");
    return true;
  },
};
const repositoryModule = new Module(repositoryModulePath);
repositoryModule.filename = repositoryModulePath;
repositoryModule.loaded = true;
repositoryModule.exports = repositoryExports;
routeRequire.cache[repositoryModulePath] = repositoryModule;

const cacheModule = new Module(cacheModulePath);
cacheModule.filename = cacheModulePath;
cacheModule.loaded = true;
cacheModule.exports = {
  invalidateCategoryPublicCache: async () => undefined,
  invalidateProductPublicCache: async () => undefined,
  invalidateHomepagePublicCache: async () => undefined,
};
routeRequire.cache[cacheModulePath] = cacheModule;

for (const spec of routeSpecs) {
  routeMocks[spec.name] = routeRequire(spec.routePath) as DeleteRoute;
}

test.beforeEach(() => {
  failureFor = null;
});

test.after(() => {
  for (const [path, previousModule] of previousModules) {
    if (previousModule) routeRequire.cache[path] = previousModule;
    else delete routeRequire.cache[path];
  }
});

for (const spec of routeSpecs) {
  test(`${spec.name} delete route hides internal errors in HTTP 500 responses`, async () => {
    failureFor = spec.name;
    const originalConsoleError = console.error;
    const loggedErrors: unknown[][] = [];
    console.error = (...args: unknown[]) => loggedErrors.push(args);

    let response: Response;
    let body: unknown;
    try {
      response = await routeMocks[spec.name].POST(
        new Request(`http://localhost/api/admin/${spec.name}/delete`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ [spec.bodyKey]: `${spec.name}-id` }),
        }),
      );
      body = await response.json();
    } finally {
      console.error = originalConsoleError;
    }

    assert.equal(response.status, 500);
    assert.deepEqual(body, {
      success: false,
      error: "Unexpected server error",
    });
    assert.equal(JSON.stringify(body).includes("secret"), false);
    assert.deepEqual(loggedErrors, [
      [spec.logMessage, new Error(`database ${spec.name} secret`)],
    ]);
  });
}
