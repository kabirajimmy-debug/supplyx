import { tenantDb } from "@/lib/tenant-db"
import { countryCode } from "@/lib/country-codes"
export { computeDocumentStatus, type DocumentStatus } from "@/lib/document-status"

/** e.g. "CAR-UG-000001" — a permanent internal ID independent of SCAC, which many carriers (especially road transporters) don't have. */
export async function nextCarrierCode(orgId: string, country?: string | null) {
  const db = tenantDb(orgId)
  const count = await db.carrier.count()
  return `CAR-${countryCode(country)}-${String(count + 1).padStart(6, "0")}`
}

/** Real, computed carrier performance — not a manually-entered score. */
export async function computeCarrierPerformance(orgId: string, carrierId: string) {
  const db = tenantDb(orgId)
  const shipments = await db.shipment.findMany({
    where: { carrierId },
    include: { milestones: { where: { status: "DELIVERED" }, orderBy: { createdAt: "asc" }, take: 1 } },
  })

  const totalShipments = shipments.length
  const delivered = shipments.filter((s) => s.milestones.length > 0)
  const withEta = delivered.filter((s) => s.eta)
  const onTime = withEta.filter((s) => s.milestones[0].createdAt.getTime() <= s.eta!.getTime())
  const onTimePercent = withEta.length > 0 ? Math.round((onTime.length / withEta.length) * 1000) / 10 : null

  const transitTimes = delivered
    .filter((s) => s.etd)
    .map((s) => (s.milestones[0].createdAt.getTime() - s.etd!.getTime()) / 86_400_000)
  const avgTransitDays = transitTimes.length > 0 ? Math.round((transitTimes.reduce((a, b) => a + b, 0) / transitTimes.length) * 10) / 10 : null

  return {
    totalShipments,
    deliveredShipments: delivered.length,
    onTimePercent,
    avgTransitDays,
  }
}
