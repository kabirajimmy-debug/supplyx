import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const OPEN_PO_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "PARTIALLY_RECEIVED"]
const COMMITTED_PO_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"]
const DELAYED_PO_AGE_DAYS = 14 // a PO still open this long past creation, with no ETA field to check, is flagged delayed
const CUSTOMS_ATTENTION_SHIPMENT_STATUSES = ["CUSTOMS_QUERY", "INSPECTION_REQUIRED", "AWAITING_PAYMENT"]
const CUSTOMS_ATTENTION_DECLARATION_STATUSES = ["UNDER_ASSESSMENT", "AWAITING_PAYMENT", "UNDER_REVIEW"]

/**
 * Every figure here is computed live from Phases 2-7's real data — nothing
 * hard-coded. Each KPI links back to the underlying records for drill-down.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [purchaseOrders, shipments, suppliers, inventorySummaryRows, products, declarationsNeedingAttention, declarationsOnHold] = await Promise.all([
    db.purchaseOrder.findMany({ include: { lines: true, goodsReceipts: { select: { receivedAt: true } } } }),
    db.shipment.findMany({ include: { milestones: { where: { status: "DELIVERED" } } } }),
    db.supplier.findMany({ where: { status: "ACTIVE" } }),
    db.inventoryTransaction.groupBy({ by: ["productId"], _sum: { qty: true } }),
    db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, cost: true, reorderPoint: true } }),
    db.customsDeclaration.count({ where: { isCurrentVersion: true, status: { in: CUSTOMS_ATTENTION_DECLARATION_STATUSES } } }),
    db.customsDeclaration.count({ where: { isCurrentVersion: true, onHold: true } }),
  ])

  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000

  const openPOs = purchaseOrders.filter((po) => OPEN_PO_STATUSES.includes(po.status))
  const delayedPOs = openPOs.filter((po) => now - po.createdAt.getTime() > DELAYED_PO_AGE_DAYS * dayMs)

  const totalSpend = purchaseOrders
    .filter((po) => COMMITTED_PO_STATUSES.includes(po.status))
    .reduce((sum, po) => sum + po.lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitPrice), 0), 0)

  const activeShipments = shipments.filter((s) => s.status !== "DELIVERED")
  const delayedShipments = activeShipments.filter((s) => s.eta && s.eta.getTime() < now)

  const deliveredOnTime = shipments.filter((s) => {
    const deliveredMilestone = s.milestones[0]
    return deliveredMilestone && s.eta && deliveredMilestone.createdAt.getTime() <= s.eta.getTime()
  })
  const deliveredTotal = shipments.filter((s) => s.milestones.length > 0 && s.eta)
  const onTimeDeliveryPercent = deliveredTotal.length > 0 ? Math.round((deliveredOnTime.length / deliveredTotal.length) * 1000) / 10 : null

  // Average lead time: PO creation -> first goods receipt, across POs that have received something.
  const leadTimes = purchaseOrders
    .filter((po) => po.goodsReceipts.length > 0)
    .map((po) => {
      const firstReceipt = po.goodsReceipts.reduce((earliest, r) => (r.receivedAt < earliest ? r.receivedAt : earliest), po.goodsReceipts[0].receivedAt)
      return (firstReceipt.getTime() - po.createdAt.getTime()) / dayMs
    })
  const avgLeadTimeDays = leadTimes.length > 0 ? Math.round((leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length) * 10) / 10 : null

  const stockMap = new Map(inventorySummaryRows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
  const inventoryValue = products.reduce((sum, p) => sum + (stockMap.get(p.id) ?? 0) * Number(p.cost ?? 0), 0)
  const stockouts = products.filter((p) => (stockMap.get(p.id) ?? 0) <= 0).length

  const avgQualityScore = suppliers.length > 0 ? Math.round(suppliers.reduce((s, sup) => s + sup.qualityScore, 0) / suppliers.length) : null
  const avgDeliveryScore = suppliers.length > 0 ? Math.round(suppliers.reduce((s, sup) => s + sup.deliveryScore, 0) / suppliers.length) : null
  const avgRiskScore = suppliers.length > 0 ? Math.round(suppliers.reduce((s, sup) => s + sup.riskScore, 0) / suppliers.length) : null

  const shipmentsNeedingCustomsAttention = shipments.filter((s) => s.customsStatus && CUSTOMS_ATTENTION_SHIPMENT_STATUSES.includes(s.customsStatus)).length
  const customsExceptions = shipmentsNeedingCustomsAttention + declarationsNeedingAttention + declarationsOnHold

  return NextResponse.json({
    totalSpend,
    openPOs: openPOs.length,
    delayedPOs: delayedPOs.length,
    activeShipments: activeShipments.length,
    delayedShipments: delayedShipments.length,
    inventoryValue,
    stockouts,
    avgQualityScore,
    avgDeliveryScore,
    avgRiskScore,
    avgLeadTimeDays,
    onTimeDeliveryPercent,
    customsExceptions,
  })
})
