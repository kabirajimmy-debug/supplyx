import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { computeDocumentStatus } from "@/lib/document-status"

const ATTENTION_STATUSES = ["CUSTOMS_QUERY", "INSPECTION_REQUIRED", "AWAITING_PAYMENT"]

export interface LogisticsAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

/**
 * Logistics module overview — active/delayed/in-transit/at-customs/delivered
 * counts plus status and mode breakdowns, all derived live from Shipment and
 * Container rows (the same tables Shipments/Carriers/Customs pages use).
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

  const [shipments, carrierDocuments] = await Promise.all([
    db.shipment.findMany({
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        mode: true,
        customsStatus: true,
        eta: true,
        originPort: true,
        destPort: true,
        updatedAt: true,
        cargoLines: { select: { hsCode: true } },
        _count: { select: { containers: true } },
      },
    }),
    db.carrier.findMany({ select: { id: true, name: true, documents: { select: { id: true, type: true, expiryDate: true } } } }),
  ])

  // Container has no orgId of its own — it's scoped via shipmentId -> Shipment.orgId,
  // so it must be reached through the already tenant-scoped `shipments` query above,
  // never as a standalone db.container.count() (that would count every org's containers).
  const containerCount = shipments.reduce((sum, s) => sum + s._count.containers, 0)

  const activeShipments = shipments.filter((s) => s.status !== "DELIVERED")
  const delayedShipments = activeShipments.filter((s) => s.eta && s.eta.getTime() < now.getTime())
  const inTransitStatuses = ["PICKUP", "AT_ORIGIN", "IN_TRANSIT", "AT_PORT", "IN_TRANSIT_INLAND"]
  const inTransit = shipments.filter((s) => inTransitStatuses.includes(s.status))
  const atCustoms = shipments.filter((s) => s.status === "CUSTOMS")
  const deliveredThisMonth = shipments.filter((s) => s.status === "DELIVERED" && s.updatedAt >= startOfMonth)

  const statusCounts = new Map<string, number>()
  for (const s of shipments) statusCounts.set(s.status, (statusCounts.get(s.status) ?? 0) + 1)

  const modeCounts = new Map<string, number>()
  for (const s of shipments) modeCounts.set(s.mode, (modeCounts.get(s.mode) ?? 0) + 1)

  const alerts: LogisticsAlert[] = []

  for (const s of delayedShipments.slice(0, 5)) {
    const daysLate = Math.round((now.getTime() - s.eta!.getTime()) / 86_400_000)
    alerts.push({
      id: `delayed-${s.id}`,
      severity: "critical",
      title: "Shipment delayed",
      subtitle: `${s.originPort} → ${s.destPort} — ${daysLate} day(s) past ETA`,
      actionLabel: "View shipment",
      actionHref: `/dashboard/logistics/shipments/${s.id}`,
    })
  }

  const customsAttention = shipments.filter((s) => s.customsStatus && ATTENTION_STATUSES.includes(s.customsStatus)).slice(0, 5)
  for (const s of customsAttention) {
    alerts.push({
      id: `customs-${s.id}`,
      severity: "warning",
      title: "Shipment needs customs action",
      subtitle: `${s.referenceNumber ?? s.id} — ${s.customsStatus?.replace(/_/g, " ").toLowerCase()}`,
      actionLabel: "View shipment",
      actionHref: `/dashboard/logistics/shipments/${s.id}`,
    })
  }

  const missingHsCode = shipments.filter((s) => s.cargoLines.length > 0 && s.cargoLines.some((l) => !l.hsCode)).slice(0, 5)
  for (const s of missingHsCode) {
    alerts.push({
      id: `hs-${s.id}`,
      severity: "warning",
      title: "Missing HS code on cargo line",
      subtitle: s.referenceNumber ?? s.id,
      actionLabel: "View shipment",
      actionHref: `/dashboard/logistics/shipments/${s.id}`,
    })
  }

  const expiringDocs = carrierDocuments
    .flatMap((c) => c.documents.map((d) => ({ ...d, carrierId: c.id, carrierName: c.name, status: computeDocumentStatus(d.expiryDate) })))
    .filter((d) => d.status === "expiring_soon" || d.status === "expired")
    .slice(0, 5)
  for (const d of expiringDocs) {
    alerts.push({
      id: `doc-${d.id}`,
      severity: d.status === "expired" ? "critical" : "warning",
      title: d.status === "expired" ? "Carrier document expired" : "Carrier document expiring soon",
      subtitle: `${d.carrierName} — ${d.type.replaceAll("_", " ")}`,
      actionLabel: "View carrier",
      actionHref: `/dashboard/logistics/carriers/${d.carrierId}`,
    })
  }

  return NextResponse.json({
    activeShipments: activeShipments.length,
    delayedShipments: delayedShipments.length,
    inTransit: inTransit.length,
    atCustoms: atCustoms.length,
    deliveredThisMonth: deliveredThisMonth.length,
    totalContainers: containerCount,
    byStatus: [...statusCounts.entries()].map(([status, count]) => ({ status, count })),
    byMode: [...modeCounts.entries()].map(([mode, count]) => ({ mode, count })),
    alerts,
  })
})
