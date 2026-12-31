import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { geocodeMany } from "@/lib/geocoding"
import { countryCentroid } from "@/lib/country-centroids"
import { findWorldPort } from "@/lib/world-ports"
import { distanceKm, interpolate } from "@/lib/great-circle"

export type MovementState = "planned" | "moving" | "customs" | "delivered"
export type PointPrecision = "exact" | "port" | "city" | "country"

export interface MovementPoint {
  label: string
  country: string | null
  lat: number
  lng: number
  precision: PointPrecision
}

export interface Movement {
  id: string
  reference: string
  href: string
  mode: string
  status: string
  state: MovementState
  priority: string
  shipmentType: string | null
  customerName: string | null
  carrier: string | null
  containers: number
  etd: string | null
  eta: string | null
  delayed: boolean
  daysLate: number
  /** 0–1 along the route. From the shipment's stage; within "in transit" it follows the clock between ETD and ETA. */
  progress: number
  origin: MovementPoint
  dest: MovementPoint
  position: { lat: number; lng: number; source: "gps" | "estimated"; recordedAt: string | null }
  distanceKm: number
  legs: { mode: string; from: string; to: string; status: string }[]
}

export interface MovementLane {
  key: string
  from: string
  to: string
  shipments: number
  active: number
  delayed: number
  modes: string[]
}

export interface MovementInsight {
  id: string
  severity: "critical" | "warning" | "info"
  title: string
  detail: string
  href: string
}

const DELIVERED_WINDOW_DAYS = 30
const DAY = 86_400_000

/** Where a shipment in each stage sits along its route. IN_TRANSIT is refined by the clock below. */
const STAGE_PROGRESS: Record<string, number> = {
  PLANNED: 0,
  BOOKED: 0,
  PICKUP: 0.03,
  AT_ORIGIN: 0.06,
  IN_TRANSIT: 0.5,
  AT_PORT: 0.88,
  CUSTOMS: 0.9,
  RELEASED: 0.92,
  IN_TRANSIT_INLAND: 0.96,
  DELIVERED: 1,
}

function stateOf(status: string): MovementState {
  if (status === "DELIVERED") return "delivered"
  if (status === "PLANNED" || status === "BOOKED") return "planned"
  if (status === "CUSTOMS" || status === "AT_PORT" || status === "RELEASED") return "customs"
  return "moving"
}

const validCoord = (lat: number | null, lng: number | null): lat is number => lat != null && lng != null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0)

interface RawPoint {
  lat: number | null
  lng: number | null
  port: string
  city: string | null
  country: string | null
}

/**
 * Global movements board: every active shipment (plus the last 30 days of
 * deliveries) with a mappable origin, destination and current position.
 *
 * Nothing here is synthetic, but two things are derived and labelled so:
 * - Route end points use the shipment's own captured coordinates when it has
 *   them; otherwise the port/city text is resolved against the built-in
 *   port gazetteer, then the geocoder, then the country centre. `precision`
 *   says which.
 * - The current position is the latest recorded GPS checkpoint when there is
 *   one ("gps"); otherwise it is placed along the route from the shipment's
 *   stage and schedule ("estimated"). No carrier tracking feed is connected.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const now = Date.now()

  const shipments = await db.shipment.findMany({
    where: { OR: [{ status: { not: "DELIVERED" } }, { updatedAt: { gte: new Date(now - DELIVERED_WINDOW_DAYS * DAY) } }] },
    orderBy: { updatedAt: "desc" },
    take: 500,
    select: {
      id: true,
      referenceNumber: true,
      mode: true,
      status: true,
      priority: true,
      shipmentType: true,
      customerName: true,
      etd: true,
      eta: true,
      originPort: true,
      destPort: true,
      originCountry: true,
      originCity: true,
      originLat: true,
      originLng: true,
      destCountry: true,
      destCity: true,
      destLat: true,
      destLng: true,
      customsDeclarationNumber: true,
      carrier: { select: { name: true } },
      legs: { orderBy: { legNumber: "asc" }, select: { mode: true, fromLocation: true, toLocation: true, status: true } },
      checkpoints: { orderBy: { recordedAt: "desc" }, take: 1, select: { lat: true, lng: true, recordedAt: true } },
      _count: { select: { containers: true } },
    },
  })

  // Resolve every end point: own coordinates → port gazetteer → geocoder → country centre.
  const raw = new Map<string, { origin: RawPoint; dest: RawPoint }>()
  const toGeocode: { address: string; country: string }[] = []
  const geocodeKey = (p: RawPoint) => (p.country ? `${(p.city ?? p.port).toLowerCase()}|${p.country.toLowerCase()}` : null)
  const geocodeItems = new Map<string, { address: string; country: string }>()
  for (const s of shipments) {
    const origin: RawPoint = { lat: s.originLat, lng: s.originLng, port: s.originPort, city: s.originCity, country: s.originCountry }
    const dest: RawPoint = { lat: s.destLat, lng: s.destLng, port: s.destPort, city: s.destCity, country: s.destCountry }
    raw.set(s.id, { origin, dest })
    for (const p of [origin, dest]) {
      if (validCoord(p.lat, p.lng) || findWorldPort(p.port) || findWorldPort(p.city)) continue
      const key = geocodeKey(p)
      if (key && !geocodeItems.has(key)) {
        const item = { address: p.city ?? p.port, country: p.country! }
        geocodeItems.set(key, item)
        toGeocode.push(item)
      }
    }
  }
  const geocoded = toGeocode.length ? await geocodeMany(toGeocode, { budgetMs: 5000 }) : new Map()

  const resolve = (p: RawPoint): MovementPoint | null => {
    const label = p.city && p.city.toLowerCase() !== p.port.toLowerCase() ? `${p.port} (${p.city})` : p.port
    if (validCoord(p.lat, p.lng)) return { label, country: p.country, lat: p.lat, lng: p.lng!, precision: "exact" }
    const port = findWorldPort(p.port) ?? findWorldPort(p.city)
    if (port) return { label, country: p.country ?? port.country, lat: port.lat, lng: port.lng, precision: "port" }
    const key = geocodeKey(p)
    const hit = key ? geocoded.get(geocodeItems.get(key)!) : null
    if (hit) return { label, country: p.country, lat: hit.latitude, lng: hit.longitude, precision: hit.precision === "country" ? "country" : "city" }
    const centroid = countryCentroid(p.country)
    return centroid ? { label, country: p.country, lat: centroid.lat, lng: centroid.lng, precision: "country" } : null
  }

  const movements: Movement[] = []
  const unlocated: { id: string; reference: string; href: string }[] = []

  for (const s of shipments) {
    const points = raw.get(s.id)!
    const origin = resolve(points.origin)
    const dest = resolve(points.dest)
    const reference = s.referenceNumber ?? s.id.slice(-8).toUpperCase()
    const href = `/dashboard/logistics/shipments/${s.id}`
    if (!origin || !dest) {
      unlocated.push({ id: s.id, reference, href })
      continue
    }

    let progress = STAGE_PROGRESS[s.status] ?? 0
    if (s.status === "IN_TRANSIT" && s.etd && s.eta && s.eta.getTime() > s.etd.getTime()) {
      const elapsed = (now - s.etd.getTime()) / (s.eta.getTime() - s.etd.getTime())
      progress = 0.1 + Math.min(1, Math.max(0, elapsed)) * 0.75
    }

    const a: [number, number] = [origin.lng, origin.lat]
    const b: [number, number] = [dest.lng, dest.lat]
    const checkpoint = s.checkpoints[0]
    const estimated = interpolate(a, b, progress)
    const delayed = s.status !== "DELIVERED" && !!s.eta && s.eta.getTime() < now

    movements.push({
      id: s.id,
      reference,
      href,
      mode: s.mode,
      status: s.status,
      state: stateOf(s.status),
      priority: s.priority,
      shipmentType: s.shipmentType,
      customerName: s.customerName,
      carrier: s.carrier?.name ?? null,
      containers: s._count.containers,
      etd: s.etd?.toISOString() ?? null,
      eta: s.eta?.toISOString() ?? null,
      delayed,
      daysLate: delayed ? Math.max(1, Math.round((now - s.eta!.getTime()) / DAY)) : 0,
      progress,
      origin,
      dest,
      position:
        checkpoint && s.status !== "DELIVERED" && validCoord(checkpoint.lat, checkpoint.lng)
          ? { lat: checkpoint.lat, lng: checkpoint.lng, source: "gps", recordedAt: checkpoint.recordedAt.toISOString() }
          : { lat: estimated[1], lng: estimated[0], source: "estimated", recordedAt: null },
      distanceKm: Math.round(distanceKm(a, b)),
      legs: s.legs.map((l) => ({ mode: l.mode, from: l.fromLocation, to: l.toLocation, status: l.status })),
    })
  }

  // Trade lanes, country to country (falls back to the port name when the country isn't known).
  const lanes = new Map<string, MovementLane>()
  for (const m of movements) {
    const from = m.origin.country ?? m.origin.label
    const to = m.dest.country ?? m.dest.label
    const key = `${from}→${to}`
    const lane = lanes.get(key) ?? { key, from, to, shipments: 0, active: 0, delayed: 0, modes: [] }
    lane.shipments++
    if (m.state !== "delivered") lane.active++
    if (m.delayed) lane.delayed++
    if (!lane.modes.includes(m.mode)) lane.modes.push(m.mode)
    lanes.set(key, lane)
  }

  const active = movements.filter((m) => m.state !== "delivered")
  const withEta = active.filter((m) => m.eta)
  const delayed = active.filter((m) => m.delayed).sort((a, b) => b.daysLate - a.daysLate)
  const countries = new Set(movements.flatMap((m) => [m.origin.country, m.dest.country]).filter(Boolean))

  // The Logistics Agent's watch list — plain rules over the records above, no model involved.
  const insights: MovementInsight[] = []
  for (const m of delayed.slice(0, 4)) {
    insights.push({
      id: `late-${m.id}`,
      severity: m.daysLate >= 7 ? "critical" : "warning",
      title: `${m.reference} is ${m.daysLate} day${m.daysLate === 1 ? "" : "s"} past ETA`,
      detail: `${m.origin.label} → ${m.dest.label}, still ${m.status.replace(/_/g, " ").toLowerCase()}. ${m.carrier ? `Get a revised ETA from ${m.carrier}` : "No carrier is assigned — assign one"} and update the shipment.`,
      href: m.href,
    })
  }
  const notDeparted = active.filter((m) => m.state === "planned" && m.etd && new Date(m.etd).getTime() < now)
  if (notDeparted.length) {
    insights.push({
      id: "not-departed",
      severity: "warning",
      title: `${notDeparted.length} shipment${notDeparted.length === 1 ? " has" : "s have"} passed the planned departure without moving`,
      detail: `${notDeparted.slice(0, 3).map((m) => m.reference).join(", ")}${notDeparted.length > 3 ? "…" : ""} — still planned or booked. Confirm pickup or move the ETD.`,
      href: notDeparted[0].href,
    })
  }
  const byId = new Map(shipments.map((s) => [s.id, s]))
  const arrivingUncleared = active.filter((m) => m.shipmentType === "IMPORT" && m.eta && new Date(m.eta).getTime() - now < 5 * DAY && !m.delayed && !byId.get(m.id)?.customsDeclarationNumber)
  if (arrivingUncleared.length) {
    insights.push({
      id: "pre-clear",
      severity: "warning",
      title: `${arrivingUncleared.length} import${arrivingUncleared.length === 1 ? "" : "s"} arriving within 5 days with no customs declaration`,
      detail: `${arrivingUncleared.slice(0, 3).map((m) => m.reference).join(", ")} — lodge the declaration before arrival to avoid storage and demurrage.`,
      href: arrivingUncleared[0].href,
    })
  }
  const noCarrier = active.filter((m) => !m.carrier && !m.delayed)
  if (noCarrier.length) {
    insights.push({
      id: "no-carrier",
      severity: "info",
      title: `${noCarrier.length} active shipment${noCarrier.length === 1 ? " has" : "s have"} no carrier assigned`,
      detail: `${noCarrier.slice(0, 3).map((m) => m.reference).join(", ")}${noCarrier.length > 3 ? "…" : ""}`,
      href: noCarrier[0].href,
    })
  }
  const busiest = [...lanes.values()].sort((a, b) => b.active - a.active)[0]
  if (busiest && active.length >= 4 && busiest.active / active.length >= 0.6) {
    insights.push({
      id: "lane-concentration",
      severity: "info",
      title: `${Math.round((busiest.active / active.length) * 100)}% of active shipments run on one lane`,
      detail: `${busiest.from} → ${busiest.to} carries ${busiest.active} of ${active.length}. A disruption on this lane would hit most of your freight — consider a second route or carrier.`,
      href: "/dashboard/logistics/shipments",
    })
  }
  if (unlocated.length) {
    insights.push({
      id: "unlocated",
      severity: "info",
      title: `${unlocated.length} shipment${unlocated.length === 1 ? "" : "s"} can't be placed on the map`,
      detail: `${unlocated.slice(0, 3).map((u) => u.reference).join(", ")} — add the origin and destination country or city.`,
      href: unlocated[0].href,
    })
  }

  return NextResponse.json({
    movements,
    lanes: [...lanes.values()].sort((a, b) => b.active - a.active || b.shipments - a.shipments).slice(0, 12),
    insights,
    unlocated,
    summary: {
      tracked: movements.length,
      active: active.length,
      moving: active.filter((m) => m.state === "moving").length,
      delayed: delayed.length,
      // Of active shipments that have an ETA, the share not yet past it.
      onSchedulePercent: withEta.length ? Math.round(((withEta.length - delayed.length) / withEta.length) * 100) : null,
      avgDaysLate: delayed.length ? Math.round((delayed.reduce((sum, m) => sum + m.daysLate, 0) / delayed.length) * 10) / 10 : 0,
      countries: countries.size,
      lanes: lanes.size,
      distanceKm: active.reduce((sum, m) => sum + m.distanceKm, 0),
      gpsTracked: active.filter((m) => m.position.source === "gps").length,
    },
    serverTime: new Date(now).toISOString(),
  })
})
