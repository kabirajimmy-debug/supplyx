import { prisma } from "@/lib/prisma"
import { countryCentroid } from "@/lib/country-centroids"
import { geocodeMany, type LocationPrecision } from "@/lib/geocoding"

/**
 * Supplier map positions, stored on the Supplier row.
 *
 * A position is geocoded once from the supplier's address + country and then
 * read straight from the database, so maps no longer depend on the geocoder
 * (or its cache) being warm. It is refreshed when:
 *  - the address or country was edited since it was geocoded, or
 *  - only a country-level position was found for a supplier that does have an
 *    address, and that attempt is more than RETRY_DAYS old (the geocoder may
 *    do better later, e.g. after a Google Maps key is added).
 */

export interface SupplierLocation {
  latitude: number
  longitude: number
  precision: LocationPrecision
}

/** The fields a query must select for `locateSuppliers` to work. */
export const SUPPLIER_LOCATION_SELECT = {
  id: true,
  orgId: true,
  country: true,
  address: true,
  latitude: true,
  longitude: true,
  locationPrecision: true,
  geocodedFor: true,
  geocodedAt: true,
} as const

interface LocatableSupplier {
  id: string
  orgId: string
  country: string
  address: string | null
  latitude: number | null
  longitude: number | null
  locationPrecision: string | null
  geocodedFor: string | null
  geocodedAt: Date | null
}

const RETRY_DAYS = 30
const PRECISIONS: readonly string[] = ["address", "city", "country"]

function sourceKey(s: { address: string | null; country: string }) {
  return `${s.country.trim().toLowerCase()}|${(s.address ?? "").trim().toLowerCase().replace(/\s+/g, " ")}`
}

function validCoord(lat: number | null, lng: number | null): lat is number {
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

function stored(s: LocatableSupplier): SupplierLocation | null {
  if (!validCoord(s.latitude, s.longitude) || !s.locationPrecision || !PRECISIONS.includes(s.locationPrecision)) return null
  return { latitude: s.latitude, longitude: s.longitude!, precision: s.locationPrecision as LocationPrecision }
}

function isFresh(s: LocatableSupplier, location: SupplierLocation) {
  if (s.geocodedFor !== sourceKey(s)) return false
  if (location.precision === "country" && s.address?.trim()) {
    const age = Date.now() - (s.geocodedAt?.getTime() ?? 0)
    if (age > RETRY_DAYS * 86_400_000) return false
  }
  return true
}

/**
 * Positions for a list of suppliers, keyed by supplier id. Stored positions
 * are used as-is; missing or stale ones are geocoded (within `budgetMs`) and
 * written back. A supplier whose geocode didn't finish in time keeps its old
 * position, or falls back to its country's centre for this response only —
 * it is picked up and stored on a later request. Suppliers that can't be
 * placed at all are absent from the result.
 */
export async function locateSuppliers<T extends LocatableSupplier>(suppliers: T[], { budgetMs = 6000 } = {}): Promise<Map<string, SupplierLocation>> {
  const out = new Map<string, SupplierLocation>()
  const pending: T[] = []

  for (const s of suppliers) {
    const location = stored(s)
    if (location) out.set(s.id, location)
    if (!location || !isFresh(s, location)) pending.push(s)
  }
  if (pending.length === 0) return out

  const geocoded = await geocodeMany(pending, { budgetMs })
  const writes: Promise<unknown>[] = []
  const now = new Date()

  for (const s of pending) {
    const geo = geocoded.get(s)
    if (geo) {
      out.set(s.id, geo)
      writes.push(
        prisma.supplier.updateMany({
          // Scoped by org as well as id, and only if the address hasn't changed underneath us.
          where: { id: s.id, orgId: s.orgId, country: s.country, address: s.address },
          data: { latitude: geo.latitude, longitude: geo.longitude, locationPrecision: geo.precision, geocodedFor: sourceKey(s), geocodedAt: now },
        })
      )
    } else if (!out.has(s.id)) {
      const centroid = countryCentroid(s.country)
      if (centroid) out.set(s.id, { latitude: centroid.lat, longitude: centroid.lng, precision: "country" })
    }
  }

  // Storing the result must never fail the map request.
  await Promise.allSettled(writes)
  return out
}
