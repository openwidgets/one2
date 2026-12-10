import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

const redisConfigured = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
let redis: Redis | null = null;
const localWindows = new Map<string, { count: number; resetAt: number }>();
export type RateLimitOptions = { key: string; limit: number; windowSeconds: number };

/** Shared production limiter. Production fails closed without Redis; in-memory fallback is development-only. */
export async function enforceRateLimit(options: RateLimitOptions): Promise<NextResponse | null> {
  const { key, limit, windowSeconds } = options;
  if (!key || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(windowSeconds) || windowSeconds < 1) {
    return NextResponse.json({ error: "Rate limiter configuration is invalid." }, { status: 500 });
  }
  if (redisConfigured) {
    try {
      redis ??= Redis.fromEnv();
      const redisKey = `one2:rate:${key}`;
      const count = await redis.incr(redisKey);
      if (count === 1) await redis.expire(redisKey, windowSeconds);
      const remaining = await redis.ttl(redisKey);
      if (count > limit) {
        return NextResponse.json({ error: "Too many requests. Please wait before trying again." }, {
          status: 429, headers: { "Retry-After": String(Math.max(1, Number(remaining))), "Cache-Control": "no-store" },
        });
      }
      return null;
    } catch { return NextResponse.json({ error: "Request protection is temporarily unavailable. Please retry." }, { status: 503 }); }
  }

  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Request protection is not configured." }, { status: 503 });
  const now = Date.now();
  const current = localWindows.get(key);
  let count: number;
  let ttl: number;
  if (!current || current.resetAt <= now) {
    localWindows.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    count = 1; ttl = windowSeconds;
  } else {
    current.count += 1; count = current.count;
    ttl = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
  }
  if (count > limit) return NextResponse.json({ error: "Too many requests. Please wait before trying again." }, {
    status: 429, headers: { "Retry-After": String(ttl), "Cache-Control": "no-store" },
  });
  return null;
}
