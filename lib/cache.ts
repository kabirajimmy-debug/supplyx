import { Redis } from "@upstash/redis"

// Lazy + optional: if UPSTASH_REDIS_REST_URL/TOKEN aren't set, every helper
// below degrades to "no caching" (calls fetcher directly / no-ops on
// invalidate) instead of throwing, so missing Redis config never takes down
// a route the way an eagerly-constructed, unconfigured Resend client did in
// Phase 1. Configure Redis and this starts caching for free.
function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return new Redis({ url, token })
}

const redis = getRedisClient()

const DEFAULT_TTL_SECONDS = 60

function tagSetKey(orgId: string, tag: string) {
  return `tag:${orgId}:${tag}`
}

function namespacedKey(orgId: string, key: string) {
  return `org:${orgId}:${key}`
}

/**
 * Cache-aside read: returns the cached value for `key` (scoped to `orgId`)
 * if present, otherwise calls `fetcher`, caches the result, and returns it.
 * Every entry is registered against its `tags` so a mutation can invalidate
 * everything derived from that data with `invalidateTag()` instead of having
 * to know every cache key that touched it.
 */
export async function getCachedOrFetch<T>(
  orgId: string,
  key: string,
  fetcher: () => Promise<T>,
  options?: { ttlSeconds?: number; tags?: string[] }
): Promise<T> {
  if (!redis) return fetcher()

  const fullKey = namespacedKey(orgId, key)
  const cached = await redis.get<T>(fullKey)
  if (cached !== null && cached !== undefined) return cached

  const fresh = await fetcher()
  const ttl = options?.ttlSeconds ?? DEFAULT_TTL_SECONDS

  const pipeline = redis.pipeline()
  pipeline.set(fullKey, fresh, { ex: ttl })
  for (const tag of options?.tags ?? []) {
    pipeline.sadd(tagSetKey(orgId, tag), fullKey)
    pipeline.expire(tagSetKey(orgId, tag), ttl + 60)
  }
  await pipeline.exec()

  return fresh
}

/**
 * Invalidates every cache entry tagged with `tag` for `orgId`. Call this from
 * every mutation that changes data a `getCachedOrFetch` call could have
 * cached (e.g. invalidateTag(orgId, "suppliers") after creating a supplier).
 */
export async function invalidateTag(orgId: string, tag: string): Promise<void> {
  if (!redis) return

  const setKey = tagSetKey(orgId, tag)
  const members = await redis.smembers(setKey)
  if (members.length === 0) {
    await redis.del(setKey)
    return
  }
  const pipeline = redis.pipeline()
  for (const member of members) pipeline.del(member)
  pipeline.del(setKey)
  await pipeline.exec()
}

export { redis }
