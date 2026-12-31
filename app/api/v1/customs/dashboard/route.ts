import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { computeDocumentStatus } from "@/lib/document-status"
import { CUSTOMS_STATUSES } from "@/lib/validations/logistics"
import { CUSTOMS_DECLARATION_STATUSES } from "@/lib/validations/customs"

const ATTENTION_STATUSES = ["CUSTOMS_QUERY", "INSPECTION_REQUIRED", "AWAITING_PAYMENT"]

/**
 * Real, computed customs compliance view — nothing here is fabricated or
 * pre-aggregated in a background job; every number is derived live from
 * Shipment/CarrierDocument/TradePermit/ShipmentCargoLine rows on each
 * request, the same pattern as computeCarrierPerformance().
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [shipments, carrierDocuments, permits, declarationStatusCounts, declarationTotals, declarationsOnHold] = await Promise.all([
    db.shipment.findMany({
      where: { customsStatus: { not: null } },
      select: {
        id: true,
        referenceNumber: true,
        customsStatus: true,
        customsRegime: true,
        eta: true,
        cargoLines: { select: { hsCode: true, netWeightKg: true, grossWeightKg: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.carrier.findMany({
      select: { id: true, name: true, documents: { select: { id: true, type: true, expiryDate: true } } },
    }),
    db.tradePermit.findMany({
      select: { id: true, type: true, permitNumber: true, expiryDate: true, shipmentId: true, productId: true },
    }),
    db.customsDeclaration.groupBy({ by: ["status"], where: { isCurrentVersion: true }, _count: true }),
    db.customsDeclaration.aggregate({ where: { isCurrentVersion: true }, _sum: { totalDuty: true, totalTaxes: true }, _count: true }),
    db.customsDeclaration.count({ where: { isCurrentVersion: true, onHold: true } }),
  ])

  const statusCounts: Record<string, number> = Object.fromEntries(CUSTOMS_STATUSES.map((s) => [s, 0]))
  for (const s of shipments) {
    if (s.customsStatus && s.customsStatus in statusCounts) statusCounts[s.customsStatus]++
  }

  const needsAttention = shipments
    .filter((s) => (s.customsStatus && ATTENTION_STATUSES.includes(s.customsStatus)))
    .map((s) => ({ id: s.id, referenceNumber: s.referenceNumber, customsStatus: s.customsStatus, eta: s.eta }))

  const missingHsCode = shipments
    .filter((s) => s.cargoLines.length > 0 && s.cargoLines.some((l) => !l.hsCode))
    .map((s) => ({ id: s.id, referenceNumber: s.referenceNumber, customsStatus: s.customsStatus }))

  const missingWeight = shipments
    .filter((s) => s.cargoLines.length > 0 && s.cargoLines.some((l) => l.netWeightKg === null && l.grossWeightKg === null))
    .map((s) => ({ id: s.id, referenceNumber: s.referenceNumber, customsStatus: s.customsStatus }))

  const expiringCarrierDocuments = carrierDocuments.flatMap((c) =>
    c.documents
      .map((d) => ({ ...d, status: computeDocumentStatus(d.expiryDate) }))
      .filter((d) => d.status === "expiring_soon" || d.status === "expired")
      .map((d) => ({ carrierId: c.id, carrierName: c.name, documentId: d.id, type: d.type, expiryDate: d.expiryDate, status: d.status }))
  )

  const expiringPermits = permits
    .map((p) => ({ ...p, status: computeDocumentStatus(p.expiryDate) }))
    .filter((p) => p.status === "expiring_soon" || p.status === "expired")

  const declarationStatusCountMap: Record<string, number> = Object.fromEntries(CUSTOMS_DECLARATION_STATUSES.map((s) => [s, 0]))
  for (const row of declarationStatusCounts) {
    declarationStatusCountMap[row.status] = row._count
  }

  return NextResponse.json({
    statusCounts,
    totalShipmentsTracked: shipments.length,
    alerts: {
      needsAttention,
      missingHsCode,
      missingWeight,
      expiringCarrierDocuments,
      expiringPermits,
    },
    declarationStats: {
      total: declarationTotals._count,
      byStatus: declarationStatusCountMap,
      onHold: declarationsOnHold,
      totalDuty: declarationTotals._sum.totalDuty ? Number(declarationTotals._sum.totalDuty) : 0,
      totalTaxes: declarationTotals._sum.totalTaxes ? Number(declarationTotals._sum.totalTaxes) : 0,
    },
  })
})
