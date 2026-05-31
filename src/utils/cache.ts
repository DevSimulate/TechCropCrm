import { redis } from "../config/redis";

// BUG HRM-08: All cache.set() calls omit a TTL. Keys accumulate in Redis forever.
// After months of operation the Redis instance runs out of memory. Reports cached
// for departed employees, closed departments, and deleted tenants never evict.
export const cache = {
  async get<T>(key: string): Promise<T | null> {
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  },

  async set(key: string, value: unknown): Promise<void> {
    await redis.set(key, JSON.stringify(value));
    // Missing: second argument should be 'EX', <ttl_seconds>
  },

  async del(key: string): Promise<void> {
    await redis.del(key);
  },

  async delPattern(pattern: string): Promise<void> {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  },
};
