import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { locateSuppliers, SUPPLIER_LOCATION_SELECT } from "@/lib/supplier-location"

export interface MapMarker {
  id: string
  type: "warehouse" | "carrier" | "supplier"
  label: string
  sublabel: string | null
  lat: number
  lng: number
  approximate: boolean
  href: string
}

export interface MapShipmentLine {
  id: string
  label: string
  delayed: boolean
  originLat: number
  originLng: number
  destLat: number
  destLng: number
  href: string
}

/**
 * Real geo data for the Global Network Map — no synthetic markers. Warehouse
 * and Carrier coordinates come straight from their own lat/long fields.
 * A supplier's position is geocoded from its address + country and stored on
 * the supplier (see lib/supplier-location.ts); anything less precise than a
 * street address is flagged via `approximate: true`, and the map UI must
 * disclose this rather than implying street-level precision.
 * Shipments are only plotted when the door-to-door origin/dest coordinates
 * were actually captured on that shipment; most won't have them yet, and
 * that's shown as-is rather than backfilled with a guess.
 */
function isValidCoord(lat: number, lng: number) {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [warehouses, carriers, suppliers, shipments] = await Promise.all([
    db.warehouse.findMany({
      where: { latitude: { not: null }, longitude: { not: null } },
      select: { id: true, name: true, city: true, country: true, latitude: true, longitude: true },
    }),
    db.carrier.findMany({
      where: { latitude: { not: null }, longitude: { not: null } },
      select: { id: true, name: true, city: true, country: true, latitude: true, longitude: true },
    }),
    db.supplier.findMany({ select: { ...SUPPLIER_LOCATION_SELECT, name: true } }),
    db.shipment.findMany({
      where: { originLat: { not: null }, originLng: { not: null }, destLat: { not: null }, destLng: { not: null } },
      select: { id: true, referenceNumber: true, status: true, eta: true, originLat: true, originLng: true, destLat: true, destLng: true },
    }),
  ])

  const markers: MapMarker[] = []

  for (const w of warehouses) {
    if (!isValidCoord(w.latitude!, w.longitude!)) continue
    markers.push({
      id: w.id,
      type: "warehouse",
      label: w.name,
      sublabel: [w.city, w.country].filter(Boolean).join(", ") || null,
      lat: w.latitude!,
      lng: w.longitude!,
      approximate: false,
      href: `/dashboard/warehouses/${w.id}`,
    })
  }

  for (const c of carriers) {
    if (!isValidCoord(c.latitude!, c.longitude!)) continue
    markers.push({
      id: c.id,
      type: "carrier",
      label: c.name,
      sublabel: [c.city, c.country].filter(Boolean).join(", ") || null,
      lat: c.latitude!,
      lng: c.longitude!,
      approximate: false,
      href: `/dashboard/logistics/carriers/${c.id}`,
    })
  }

  // Every supplier, at its stored position; country-level when there's no usable address.
  const located = await locateSuppliers(suppliers)
  for (const s of suppliers) {
    const geo = located.get(s.id)
    if (!geo) continue
    markers.push({
      id: s.id,
      type: "supplier",
      label: s.name,
      sublabel: s.country,
      lat: geo.latitude,
      lng: geo.longitude,
      approximate: geo.precision !== "address",
      href: `/dashboard/suppliers/${s.id}`,
    })
  }

  const shipmentLines: MapShipmentLine[] = shipments
    .filter((s) => isValidCoord(s.originLat!, s.originLng!) && isValidCoord(s.destLat!, s.destLng!))
    .map((s) => ({
      id: s.id,
      label: s.referenceNumber ?? s.id,
      delayed: s.status !== "DELIVERED" && s.eta != null && s.eta < new Date(),
      originLat: s.originLat!,
      originLng: s.originLng!,
      destLat: s.destLat!,
      destLng: s.destLng!,
      href: `/dashboard/logistics/shipments/${s.id}`,
    }))

  return NextResponse.json({ markers, shipmentLines })
})
