/**
 * Lightweight in-memory sliding-window rate limiter.
 *
 * Sufficient for a single-instance deployment (Vercel's warm lambda
 * pool runs one Node process per instance, and the MVP traffic is a
 * college demo). If this ever runs multi-instance, swap this for a
 * Redis-backed limiter (lib/rate-limit-redis.ts) with the same interface.
 */

interface Bucket {
  timestamps: number[]; // ms timestamps of hits inside the window
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number; // 0 when allowed
}

/** Checks a sliding window of `limit` events per `windowMs` per `key`. */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;

  const bucket = buckets.get(key);
  if (!bucket) {
    buckets.set(key, { timestamps: [now] });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  // Drop hits older than the window.
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0];
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: oldest + windowMs - now,
    };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: limit - bucket.timestamps.length,
    retryAfterMs: 0,
  };
}

/** Prevent the map from growing without bound when a key is idle. */
setInterval(() => {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [key, bucket] of buckets) {
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
    if (bucket.timestamps.length === 0) buckets.delete(key);
  }
}, 15 * 60 * 1000).unref?.();
