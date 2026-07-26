/**
 * Minimal in-memory rate limiter for API routes.
 *
 * Fixed-window counter keyed by an arbitrary identifier (e.g. user id, IP, or a
 * "route:id" composite). This is per-server-instance (not distributed), so it is
 * a basic abuse guard rather than a hard quota — adequate for protecting the
 * privileged routes from accidental loops or simple bursts. For multi-instance
 * deployments, back this with a shared store (e.g. Upstash Redis) later.
 */

interface Window {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Window>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Record a hit for `key` and report whether it is within `limit` per `windowMs`.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, remaining: limit - existing.count, retryAfterSeconds: 0 };
}

/**
 * Derive a best-effort client identifier from a request: prefer the authenticated
 * bearer token, fall back to forwarded IP, then a constant.
 */
export function clientKeyFromRequest(req: Request, scope: string): string {
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace("Bearer ", "").trim();
  if (token) return `${scope}:tok:${token.slice(-24)}`;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  return `${scope}:ip:${ip}`;
}

/** Clear all buckets (test helper). */
export function __resetRateLimiter(): void {
  buckets.clear();
}
