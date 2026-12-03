import crypto from "crypto";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let lastPruneAt = 0;

function pruneExpired(now: number, maxAgeMs: number) {
  if (now - lastPruneAt < 60_000) return;
  lastPruneAt = now;
  for (const [key, bucket] of buckets.entries()) {
    const fresh = bucket.timestamps.filter((ts) => now - ts < maxAgeMs);
    if (fresh.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = fresh;
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Rate limiter de janela deslizante em memória por chave (ex.: IP + rota).
 * Adequado para instâncias standalone; em clusters multi-nó pode ser trocado por Redis.
 */
export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number; now?: number }
): RateLimitResult {
  const now = options.now ?? Date.now();
  pruneExpired(now, Math.max(options.windowMs, 15 * 60_000));

  const bucket = buckets.get(key) ?? { timestamps: [] };
  const valid = bucket.timestamps.filter((ts) => now - ts < options.windowMs);

  if (valid.length >= options.limit) {
    const oldest = valid[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + options.windowMs - now) / 1000)
    );
    buckets.set(key, { timestamps: valid });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  valid.push(now);
  buckets.set(key, { timestamps: valid });
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - valid.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore() {
  buckets.clear();
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
