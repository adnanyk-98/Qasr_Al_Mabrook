import assert from "node:assert/strict";
import { test } from "node:test";

import nextConfig from "../next.config";
import { createNoindexPageMetadata } from "@/lib/seo";

test("noindex pages omit canonical and hreflang metadata", () => {
  const metadata = createNoindexPageMetadata({
    locale: "en",
    path: "/request-quote",
    title: "Request a Quote",
    description: "Contact us to request a quote.",
  });

  assert.equal(metadata.robots, "noindex, follow");
  assert.deepEqual(metadata.alternates, {});
});

test("security headers are applied by the global Next.js header rule", async () => {
  const headerRules = await nextConfig.headers?.();
  const globalRule = headerRules?.find((rule) => rule.source === "/(.*)");
  assert.ok(globalRule);

  const headers = new Map(
    globalRule.headers.map(({ key, value }) => [key.toLowerCase(), value]),
  );
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
});
