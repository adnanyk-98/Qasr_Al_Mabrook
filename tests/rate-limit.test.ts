import assert from "node:assert/strict";
import test from "node:test";

import { checkRateLimit, getRequestKey } from "@/server/rate-limit";

test("request key extraction selects the last valid forwarded IP", () => {
  assert.equal(getRequestKey("192.0.2.10"), "192.0.2.10");
  assert.equal(getRequestKey("198.51.100.25, 203.0.113.8"), "203.0.113.8");
  assert.equal(getRequestKey("2001:db8::1, 2001:db8::2"), "2001:db8::2");
});

test("request key extraction falls back for missing or ambiguous headers", () => {
  const fallback = "shared-fallback";

  assert.equal(getRequestKey(undefined, fallback), fallback);
  assert.equal(getRequestKey(null, fallback), fallback);
  assert.equal(getRequestKey("   ", fallback), fallback);
  assert.equal(getRequestKey("192.0.2.10, invalid", fallback), fallback);
  assert.equal(getRequestKey("invalid", getRequestKey("203.0.113.12")), "203.0.113.12");
  assert.equal(getRequestKey("192.0.2.10,,203.0.113.8", fallback), fallback);
  assert.equal(
    getRequestKey(Array.from({ length: 17 }, () => "192.0.2.10").join(","), fallback),
    fallback,
  );
});

test("rate limits enforce the configured count and expire predictably", (t) => {
  let now = 1_000;
  t.mock.method(Date, "now", () => now);
  const key = `rate-limit-expiry-${now}`;

  assert.deepEqual(checkRateLimit(key, 2, 1_000), {
    allowed: true,
    remaining: 1,
    retryAfterSeconds: 1,
  });
  assert.deepEqual(checkRateLimit(key, 2, 1_000), {
    allowed: true,
    remaining: 0,
    retryAfterSeconds: 1,
  });
  assert.deepEqual(checkRateLimit(key, 2, 1_000), {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 1,
  });

  now = 2_000;
  assert.deepEqual(checkRateLimit(key, 2, 1_000), {
    allowed: true,
    remaining: 1,
    retryAfterSeconds: 1,
  });
});

test("rate-limit storage remains bounded and prunes expired keys", (t) => {
  let now = 10_000;
  t.mock.method(Date, "now", () => now);

  for (let index = 0; index < 10_000; index += 1) {
    assert.equal(
      checkRateLimit(`rate-limit-capacity-${index}`, 1, 1_000).allowed,
      true,
    );
  }
  assert.equal(checkRateLimit("rate-limit-capacity-overflow", 1, 1_000).allowed, true);
  assert.equal(checkRateLimit("rate-limit-capacity-0", 1, 1_000).allowed, true);

  now += 1_000;
  for (let index = 0; index < 256; index += 1) {
    assert.equal(
      checkRateLimit(`rate-limit-expired-capacity-${index}`, 1, 1_000).allowed,
      true,
    );
  }
  assert.equal(checkRateLimit("rate-limit-after-prune", 1, 1_000).allowed, true);
});

test("invalid rate-limit settings fail closed", () => {
  assert.deepEqual(checkRateLimit("rate-limit-invalid-limit", 0, 1_000), {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 1,
  });
  assert.deepEqual(checkRateLimit("rate-limit-invalid-window", 1, 0), {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 1,
  });
});
