/**
 * A small in-memory fixed-window rate limiter. Good enough for one server
 * process; a multi-instance deployment would need a shared store instead.
 */
export interface RateLimiter {
  /** Counts one attempt. Returns how long to wait when over the limit. */
  hit(key: string): { allowed: true } | { allowed: false; retryAfterSeconds: number };
  reset(key: string): void;
}

export function createRateLimiter(options: { windowMs: number; max: number; maxKeys?: number }): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();
  const maxKeys = options.maxKeys ?? 10_000;

  const sweep = (now: number) => {
    for (const [key, entry] of windows) if (entry.resetAt <= now) windows.delete(key);
  };

  return {
    hit(key) {
      const now = Date.now();
      let entry = windows.get(key);
      if (!entry || entry.resetAt <= now) {
        if (windows.size >= maxKeys) sweep(now);
        entry = { count: 0, resetAt: now + options.windowMs };
        windows.set(key, entry);
      }
      entry.count += 1;
      if (entry.count > options.max) {
        return { allowed: false, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
      }
      return { allowed: true };
    },
    reset(key) {
      windows.delete(key);
    },
  };
}
