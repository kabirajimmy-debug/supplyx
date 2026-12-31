/**
 * Business / supplier lookup against mapping APIs — no LLM involved.
 *
 * Providers, best first:
 *  1. Google Places API (Text Search) — used when GOOGLE_MAPS_API_KEY is set.
 *     Understands product keywords ("steel pipe manufacturer in Mombasa").
 *  2. Geoapify Places (OpenStreetMap data) — used with the Geoapify key the
 *     maps already need. Lists factories and companies in an area; product
 *     keywords only match what the OpenStreetMap listing itself states.
 *
 * Every result carries the provider's own listing URL as its source, and
 * only the fields the listing actually states — nothing is inferred.
 */

export type PlacesProvider = "google" | "geoapify"

export interface PlaceResult {
  provider: PlacesProvider
  providerId: string
  name: string
  supplierType: "MANUFACTURER" | "DISTRIBUTOR" | "WHOLESALER" | "SERVICE_PROVIDER" | "UNKNOWN"
  address: string | null
  city: string | null
  country: string
  latitude: number
  longitude: number
  website: string | null
  phone: string | null
  email: string | null
  categories: string[]
  /** True when the listing itself mentions the search keyword (always true for Google, which ranks by it). */
  keywordMatch: boolean
  sourceUrl: string
}

export interface PlaceSearchInput {
  query: string
  country: string
  city?: string | null
  limit?: number
}

const GOOGLE_KEY = () => process.env.GOOGLE_MAPS_API_KEY || ""
const GEOAPIFY_KEY = () => process.env.GEOAPIFY_API_KEY || process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY || ""

export function placesProviders(): { google: boolean; geoapify: boolean; active: PlacesProvider | null } {
  const google = !!GOOGLE_KEY()
  const geoapify = !!GEOAPIFY_KEY()
  return { google, geoapify, active: google ? "google" : geoapify ? "geoapify" : null }
}

export class PlacesError extends Error {}

/** fetch with one retry — a dropped connection to the mapping API shouldn't fail the whole search. */
async function fetchRetry(url: string, init: RequestInit & { timeoutMs: number }): Promise<Response> {
  const { timeoutMs, ...rest } = init
  try {
    return await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) })
  } catch {
    try {
      return await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) })
    } catch {
      throw new PlacesError("Couldn't reach the mapping service — check the server's internet connection and try again.")
    }
  }
}

function titleCase(s: string) {
  return s.replace(/[_.]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

// ---------------------------------------------------------------------------
// Google Places API (New) — Text Search
// ---------------------------------------------------------------------------

interface GooglePlace {
  id: string
  displayName?: { text?: string }
  formattedAddress?: string
  location?: { latitude: number; longitude: number }
  websiteUri?: string
  internationalPhoneNumber?: string
  googleMapsUri?: string
  types?: string[]
  businessStatus?: string
  addressComponents?: { longText?: string; types?: string[] }[]
}

const GOOGLE_FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.websiteUri",
  "places.internationalPhoneNumber",
  "places.googleMapsUri",
  "places.types",
  "places.businessStatus",
  "places.addressComponents",
].join(",")

const GOOGLE_GENERIC_TYPES = new Set(["point_of_interest", "establishment", "store"])

function googleSupplierType(types: string[]): PlaceResult["supplierType"] {
  if (types.includes("manufacturer")) return "MANUFACTURER"
  if (types.includes("wholesaler")) return "WHOLESALER"
  if (types.some((t) => t.includes("distribut") || t === "supplier")) return "DISTRIBUTOR"
  return "UNKNOWN"
}

/**
 * Resolves a free-text place name ("Nairobi", "south africa") to a city/country
 * via the geocoder. Only confident city-, region- or country-level matches
 * count, so ordinary words don't get mistaken for places.
 */
export async function resolvePlace(text: string): Promise<{ city: string | null; country: string } | null> {
  if (!GEOAPIFY_KEY()) return null
  type Hit = { country?: string; city?: string; name?: string; rank?: { confidence?: number; importance?: number } }
  const lookup = async (type: "country" | "city"): Promise<Hit | null> => {
    const qs = new URLSearchParams({ text, type, format: "json", limit: "1", lang: "en", apiKey: GEOAPIFY_KEY() })
    const res = await fetchRetry(`https://api.geoapify.com/v1/geocode/search?${qs}`, { timeoutMs: 8000 })
    if (!res.ok) return null
    const hit = ((await res.json()) as { results?: Hit[] }).results?.[0]
    return hit?.country && (hit.rank?.confidence ?? 0) >= 0.9 ? hit : null
  }
  try {
    const [country, city] = await Promise.all([lookup("country"), lookup("city")])
    if (country) return { city: null, country: country.country! }
    // A well-known city only — obscure hamlets that happen to share a common word don't count.
    if (city && (city.rank?.importance ?? 0) >= 0.35) return { city: city.city ?? city.name ?? text, country: city.country! }
    return null
  } catch {
    return null
  }
}

async function searchGoogle({ query, country, city, limit = 20 }: PlaceSearchInput): Promise<PlaceResult[]> {
  const res = await fetchRetry("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": GOOGLE_KEY(), "X-Goog-FieldMask": GOOGLE_FIELDS },
    body: JSON.stringify({ textQuery: `${query} in ${[city, country].filter(Boolean).join(", ")}`, pageSize: Math.min(limit, 20), languageCode: "en" }),
    timeoutMs: 15_000,
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
    throw new PlacesError(`Google Places request failed (${res.status}): ${body?.error?.message ?? res.statusText}`)
  }
  const body = (await res.json()) as { places?: GooglePlace[] }
  return (body.places ?? [])
    .filter((p) => p.location && p.displayName?.text && p.businessStatus !== "CLOSED_PERMANENTLY")
    .map((p) => {
      const component = (type: string) => p.addressComponents?.find((c) => c.types?.includes(type))?.longText ?? null
      const types = p.types ?? []
      return {
        provider: "google" as const,
        providerId: p.id,
        name: p.displayName!.text!,
        supplierType: googleSupplierType(types),
        address: p.formattedAddress ?? null,
        city: component("locality") ?? component("administrative_area_level_2") ?? city ?? null,
        country: component("country") ?? country,
        latitude: p.location!.latitude,
        longitude: p.location!.longitude,
        website: p.websiteUri ?? null,
        phone: p.internationalPhoneNumber ?? null,
        email: null,
        categories: types.filter((t) => !GOOGLE_GENERIC_TYPES.has(t)).map(titleCase).slice(0, 5),
        keywordMatch: true,
        sourceUrl: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
      }
    })
}

// ---------------------------------------------------------------------------
// Geoapify Places (OpenStreetMap)
// ---------------------------------------------------------------------------

interface GeoapifyFeature {
  properties: {
    name?: string
    country?: string
    city?: string
    formatted?: string
    address_line2?: string
    lat: number
    lon: number
    categories?: string[]
    website?: string
    contact?: { phone?: string; email?: string }
    place_id: string
    datasource?: { raw?: Record<string, unknown> }
  }
}

const OSM_TYPES: Record<string, string> = { n: "node", w: "way", r: "relation" }

async function geoapifyArea(city: string | null | undefined, country: string): Promise<string | null> {
  const qs = new URLSearchParams({ text: [city, country].filter(Boolean).join(", "), type: city ? "city" : "country", format: "json", limit: "1", apiKey: GEOAPIFY_KEY() })
  const res = await fetchRetry(`https://api.geoapify.com/v1/geocode/search?${qs}`, { timeoutMs: 10_000 })
  if (!res.ok) throw new PlacesError(`Geoapify geocoding failed (${res.status})`)
  const body = (await res.json()) as { results?: { place_id?: string }[] }
  return body.results?.[0]?.place_id ?? null
}

const STOP_WORDS = new Set(["manufacturer", "manufacturers", "manufacturing", "supplier", "suppliers", "factory", "factories", "company", "companies", "industrial", "the", "and", "for", "ltd", "limited"])

async function geoapifyPlaces(params: Record<string, string>): Promise<GeoapifyFeature[]> {
  const qs = new URLSearchParams({ ...params, lang: "en", apiKey: GEOAPIFY_KEY() })
  const res = await fetchRetry(`https://api.geoapify.com/v2/places?${qs}`, { timeoutMs: 20_000 })
  if (!res.ok) throw new PlacesError(`Geoapify Places request failed (${res.status})`)
  return ((await res.json()) as { features?: GeoapifyFeature[] }).features ?? []
}

async function searchGeoapify({ query, country, city, limit = 20 }: PlaceSearchInput): Promise<PlaceResult[]> {
  const area = await geoapifyArea(city, country)
  if (!area) throw new PlacesError(`Couldn't locate "${[city, country].filter(Boolean).join(", ")}" on the map`)

  const words = [...new Set(query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP_WORDS.has(w)))].slice(0, 3)
  // Plural/singular variants so "pipes" also finds "… Pipe Industries".
  const stems = words.map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w))

  // In parallel: businesses whose NAME contains each keyword, plus the area's factories (whose tags may mention it).
  const [byName, factories] = await Promise.all([
    Promise.all(stems.map((w) => geoapifyPlaces({ categories: "production,office.company,commercial", filter: `place:${area}`, name: w, limit: "40" }).catch(() => []))),
    geoapifyPlaces({ categories: "production", filter: `place:${area}`, limit: "100" }),
  ])

  const seen = new Set<string>()
  const scored: { result: PlaceResult; score: number }[] = []
  for (const f of [...byName.flat(), ...factories]) {
    const p = f.properties
    if (!p.name || seen.has(p.place_id)) continue
    seen.add(p.place_id)
    const raw = p.datasource?.raw ?? {}
    const categories = p.categories ?? []
    const haystack = [p.name, raw.product, raw.industrial, raw.craft, raw.description, raw.operator].filter(Boolean).join(" ").toLowerCase()
    const hits = stems.filter((w) => haystack.includes(w)).length
    const isFactory = categories.some((c) => c.startsWith("production"))
    const osmType = OSM_TYPES[String(raw.osm_type ?? "")]
    const tagLabels = [raw.product, raw.industrial, raw.craft].filter((v): v is string => typeof v === "string").map(titleCase)
    const categoryLabels = categories.filter((c) => c.includes(".")).map((c) => titleCase(c.split(".").pop()!))
    const result: PlaceResult = {
      provider: "geoapify",
      providerId: p.place_id,
      name: p.name,
      supplierType: isFactory ? "MANUFACTURER" : raw.shop === "wholesale" || raw.wholesale ? "WHOLESALER" : "UNKNOWN",
      address: p.address_line2 ?? p.formatted ?? null,
      city: p.city ?? city ?? null,
      country: p.country ?? country,
      latitude: p.lat,
      longitude: p.lon,
      website: p.website ?? (typeof raw.website === "string" ? raw.website : null),
      phone: p.contact?.phone ?? null,
      email: p.contact?.email ?? null,
      categories: [...new Set([...tagLabels, ...categoryLabels])].slice(0, 5),
      keywordMatch: hits > 0,
      sourceUrl: osmType && raw.osm_id ? `https://www.openstreetmap.org/${osmType}/${raw.osm_id}` : `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`,
    }
    // Rank: keyword hits first, then factories, then listings with contact details.
    scored.push({ result, score: hits * 10 + (isFactory ? 3 : 0) + (result.website ? 1 : 0) + (result.phone || result.email ? 1 : 0) })
  }
  scored.sort((a, b) => b.score - a.score)

  // Keyword matches when there are any; otherwise the area's factories only, each flagged keywordMatch=false.
  const matched = scored.filter((r) => r.result.keywordMatch)
  return (matched.length ? matched : scored.filter((r) => r.result.supplierType === "MANUFACTURER")).slice(0, limit).map((r) => r.result)
}

/** Searches the best configured provider. Throws PlacesError with a user-presentable message on failure. */
export async function searchPlaces(input: PlaceSearchInput): Promise<{ provider: PlacesProvider; places: PlaceResult[] }> {
  const { active } = placesProviders()
  if (!active) throw new PlacesError("No mapping provider is configured — set GOOGLE_MAPS_API_KEY or NEXT_PUBLIC_GEOAPIFY_API_KEY.")
  if (active === "google") {
    try {
      return { provider: "google", places: await searchGoogle(input) }
    } catch (error) {
      if (!GEOAPIFY_KEY()) throw error
      console.error("Google Places failed, falling back to Geoapify:", error)
    }
  }
  return { provider: "geoapify", places: await searchGeoapify(input) }
}

export const PROVIDER_LABELS: Record<PlacesProvider, string> = { google: "Google Maps", geoapify: "OpenStreetMap (Geoapify)" }
