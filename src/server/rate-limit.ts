import { isIP } from "node:net";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const entries = new Map<string, RateLimitEntry>();
const maxEntries = 10_000;
const pruneInterval = 256;
const maxForwardedForHops = 16;
let callsSincePrune = 0;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

function pruneExpiredEntries(now: number) {
  for (const [key, entry] of entries) {
    if (entry.resetAt <= now) entries.delete(key);
  }
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  callsSincePrune += 1;
  if (callsSincePrune >= pruneInterval) {
    pruneExpiredEntries(now);
    callsSincePrune = 0;
  }

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !Number.isFinite(windowMs) ||
    windowMs <= 0 ||
    !Number.isFinite(now + windowMs)
  ) {
    return { allowed: false, remaining: 0, retryAfterSeconds: 1 };
  }

  const normalizedKey = key.trim() || "__empty_rate_limit_key__";
  const current = entries.get(normalizedKey);

  if (!current || current.resetAt <= now) {
    if (entries.size >= maxEntries) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey !== undefined) entries.delete(oldestKey);
    }

    entries.set(normalizedKey, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  entries.delete(normalizedKey);
  entries.set(normalizedKey, current);

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function getRequestKey(value: string | null | undefined, fallback = "unknown") {
  if (!value || value.length > maxForwardedForHops * 129) return fallback;

  // Reverse proxies append the address they observe; reject malformed or ambiguous chains.
  const hops = value.split(",").map((hop) => hop.trim());
  if (
    hops.length > maxForwardedForHops ||
    hops.some((hop) => !hop || hop.length > 128 || isIP(hop) === 0)
  ) {
    return fallback;
  }

  return hops[hops.length - 1] ?? fallback;
}
