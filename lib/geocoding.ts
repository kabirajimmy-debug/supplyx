import { countryCentroid } from "@/lib/country-centroids"
import { redis } from "@/lib/cache"

export type LocationPrecision = "address" | "city" | "country"

export interface GeocodeResult {
  latitude: number
  longitude: number
  precision: LocationPrecision
}

// The same Geoapify key the maps already use client-side (it's a public,
// domain-restrictable key) — its Geocoding API is part of the same account.
const GEOAPIFY_API_KEY = process.env.GEOAPIFY_API_KEY || process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY
// Optional: when set, Google's Geocoding API is tried first (better street-address coverage in many countries).
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY

async function geoapifySearch(params: Record<string, string>): Promise<{ lat: number; lon: number } | null> {
  if (!GEOAPIFY_API_KEY) return null
  const qs = new URLSearchParams({ ...params, format: "json", limit: "1", apiKey: GEOAPIFY_API_KEY })
  try {
    const res = await fetch(`https://api.geoapify.com/v1/geocode/search?${qs}`, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    const body = (await res.json()) as { results?: { lat: number; lon: number; rank?: { confidence?: number } }[] }
    const hit = body.results?.[0]
    if (!hit || (hit.rank?.confidence ?? 1) < 0.5) return null
    return { lat: hit.lat, lon: hit.lon }
  } catch {
    return null
  }
}

async function googleGeocode(address: string): Promise<GeocodeResult | null> {
  if (!GOOGLE_MAPS_API_KEY) return null
  const qs = new URLSearchParams({ address, key: GOOGLE_MAPS_API_KEY })
  try {
    const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${qs}`, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    const body = (await res.json()) as { results?: { geometry: { location: { lat: number; lng: number }; location_type?: string }; types?: string[] }[] }
    const hit = body.results?.[0]
    if (!hit) return null
    const types = hit.types ?? []
    const precision: LocationPrecision = types.includes("country")
      ? "country"
      : types.some((t) => t === "locality" || t.startsWith("administrative_area") || t === "postal_code")
        ? "city"
        : "address"
    return { latitude: hit.geometry.location.lat, longitude: hit.geometry.location.lng, precision }
  } catch {
    return null
  }
}

/**
 * Best-available location for a place, most precise first, always reporting
 * which precision it actually achieved — so a map never shows a
 * country-centroid pin as if it were a factory's real address. Returns null
 * only when even the country can't be placed. Never throws.
 */
export async function geocodeLocation({ address, city, country }: { address?: string | null; city?: string | null; country: string }): Promise<GeocodeResult | null> {
  if (address || city) {
    const google = await googleGeocode([address, city, country].filter(Boolean).join(", "))
    if (google && google.precision !== "country") return google
  }
  if (address) {
    const hit = await geoapifySearch({ text: [address, city, country].filter(Boolean).join(", ") })
    if (hit) return { latitude: hit.lat, longitude: hit.lon, precision: "address" }
  }
  if (city) {
    const hit = await geoapifySearch({ city, country, type: "city" })
    if (hit) return { latitude: hit.lat, longitude: hit.lon, precision: "city" }
  }
  const centroid = countryCentroid(country)
  if (centroid) return { latitude: centroid.lat, longitude: centroid.lng, precision: "country" }

  const hit = await geoapifySearch({ country, type: "country" })
  if (hit) return { latitude: hit.lat, longitude: hit.lon, precision: "country" }
  const google = await googleGeocode(country)
  return google ? { ...google, precision: "country" } : null
}

// ---------------------------------------------------------------------------
// Cached geocoding — for placing every supplier on a map without re-calling
// the geocoder on each page load. An address geocodes to the same place for
// everyone, so the cache is global (not per org) and keyed only by the
// address text. Memory first; Upstash Redis too when it's configured, so
// results survive restarts.
// ---------------------------------------------------------------------------

declare global {
  var __geocodeCache: Map<string, GeocodeResult | null> | undefined
}
const memory = (globalThis.__geocodeCache ??= new Map<string, GeocodeResult | null>())
const REDIS_TTL_SECONDS = 90 * 86_400

function cacheKey(address: string | null | undefined, country: string) {
  return `geo:v1:${country.trim().toLowerCase()}|${(address ?? "").trim().toLowerCase().replace(/\s+/g, " ")}`
}

/** Synchronous peek: undefined = not geocoded yet, null = geocoded and unplaceable. */
export function peekGeocode(address: string | null | undefined, country: string): GeocodeResult | null | undefined {
  return memory.get(cacheKey(address, country))
}

export async function geocodeCached(address: string | null | undefined, country: string): Promise<GeocodeResult | null> {
  const key = cacheKey(address, country)
  if (memory.has(key)) return memory.get(key)!
  if (redis) {
    const stored = await redis.get<GeocodeResult | "none">(key).catch(() => null)
    if (stored) {
      const value = stored === "none" ? null : stored
      memory.set(key, value)
      return value
    }
  }
  const result = await geocodeLocation({ address, country })
  memory.set(key, result)
  if (redis) await redis.set(key, result ?? "none", { ex: REDIS_TTL_SECONDS }).catch(() => {})
  return result
}

/**
 * Geocodes many (address, country) pairs with bounded concurrency and a time
 * budget. Anything not finished inside the budget keeps running in the
 * background and is served from cache on the next request.
 */
export async function geocodeMany<T extends { address?: string | null; country: string }>(items: T[], { budgetMs = 6000, concurrency = 6 } = {}): Promise<Map<T, GeocodeResult | null | undefined>> {
  const out = new Map<T, GeocodeResult | null | undefined>()
  const pending: T[] = []
  for (const item of items) {
    const hit = peekGeocode(item.address, item.country)
    out.set(item, hit)
    if (hit === undefined) pending.push(item)
  }
  if (pending.length === 0) return out

  let cursor = 0
  const worker = async () => {
    while (cursor < pending.length) {
      const item = pending[cursor++]
      out.set(item, await geocodeCached(item.address, item.country).catch(() => null))
    }
  }
  const all = Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, worker))
  await Promise.race([all, new Promise((resolve) => setTimeout(resolve, budgetMs))])
  return out
}
