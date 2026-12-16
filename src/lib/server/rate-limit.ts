export interface FixedWindowRateLimitOptions {
  windowMs: number;
  now?: () => number;
  maxEntries?: number;
}

export interface FixedWindowRateLimitResult {
  allowed: boolean;
  retryAfter?: number;
}

export interface FixedWindowRateLimit {
  check(key: string, limit: number): FixedWindowRateLimitResult;
}

interface WindowEntry {
  count: number;
  resetAt: number;
}

export function createFixedWindowRateLimit({
  windowMs,
  now = Date.now,
  maxEntries = 2_048,
}: FixedWindowRateLimitOptions): FixedWindowRateLimit {
  if (!Number.isInteger(windowMs) || windowMs <= 0) {
    throw new Error("windowMs must be a positive integer.");
  }
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    throw new Error("maxEntries must be a positive integer.");
  }

  const entries = new Map<string, WindowEntry>();

  function sweep(timestamp: number) {
    for (const [key, entry] of entries) {
      if (timestamp >= entry.resetAt) entries.delete(key);
    }
    if (entries.size <= maxEntries) return;
    for (const key of entries.keys()) {
      entries.delete(key);
      if (entries.size <= maxEntries) return;
    }
  }

  return {
    check(key, limit) {
      if (limit <= 0) return { allowed: true };
      const timestamp = now();
      const current = entries.get(key);

      if (!current || timestamp >= current.resetAt) {
        entries.set(key, { count: 1, resetAt: timestamp + windowMs });
        if (entries.size > maxEntries) sweep(timestamp);
        return { allowed: true };
      }

      current.count += 1;
      if (current.count <= limit) return { allowed: true };

      return {
        allowed: false,
        retryAfter: Math.max(
          1,
          Math.ceil((current.resetAt - timestamp) / 1_000),
        ),
      };
    },
  };
}
