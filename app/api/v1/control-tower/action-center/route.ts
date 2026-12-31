import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export interface ActionCenterAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

/**
 * Real, computed operational alerts — the same underlying signals already
 * used elsewhere (inventory status thresholds from /api/v1/inventory/summary,
 * delayed-shipment detection from the customs dashboard, cross-warehouse
 * imbalance from the Inventory Control Tower), curated down to the top few
 * of each kind so the dashboard widget stays scannable. Nothing here is
 * pre-aggregated or cached — recomputed on every request.
 */
const CUSTOMS_ATTENTION_STATUSES = ["CUSTOMS_QUERY", "INSPECTION_REQUIRED", "AWAITING_PAYMENT"]

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [products, stockByProductWarehouse, warehouses, delayedShipments, customsShipments, declarationsOnHold] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, sku: true, name: true, reorderPoint: true },
    }),
    db.inventoryTransaction.groupBy({ by: ["productId", "warehouseId"], _sum: { qty: true } }),
    db.warehouse.findMany({ select: { id: true, name: true } }),
    db.shipment.findMany({
      where: { eta: { lt: new Date() }, status: { not: "DELIVERED" } },
      select: { id: true, referenceNumber: true, originPort: true, destPort: true, eta: true },
      orderBy: { eta: "asc" },
      take: 5,
    }),
    db.shipment.findMany({
      where: { customsStatus: { in: CUSTOMS_ATTENTION_STATUSES } },
      select: { id: true, referenceNumber: true, customsStatus: true },
      take: 3,
    }),
    db.customsDeclaration.findMany({
      where: { isCurrentVersion: true, onHold: true },
      select: { id: true, declarationNumber: true, shipmentId: true },
      take: 3,
    }),
  ])

  const stockMap = new Map(stockByProductWarehouse.map((s) => [`${s.productId}:${s.warehouseId}`, Number(s._sum.qty ?? 0)]))
  const onHandTotals = new Map<string, number>()
  for (const s of stockByProductWarehouse) {
    onHandTotals.set(s.productId, (onHandTotals.get(s.productId) ?? 0) + Number(s._sum.qty ?? 0))
  }

  const alerts: ActionCenterAlert[] = []

  const outOfStock = products.filter((p) => (onHandTotals.get(p.id) ?? 0) <= 0).slice(0, 5)
  for (const p of outOfStock) {
    alerts.push({
      id: `oos-${p.id}`,
      severity: "critical",
      title: `${p.name} out of stock`,
      subtitle: `SKU ${p.sku}`,
      actionLabel: "Create requisition",
      actionHref: "/dashboard/procurement/requisitions/new",
    })
  }

  const lowStock = products
    .filter((p) => p.reorderPoint != null && (onHandTotals.get(p.id) ?? 0) > 0 && (onHandTotals.get(p.id) ?? 0) <= p.reorderPoint)
    .slice(0, 5)
  for (const p of lowStock) {
    alerts.push({
      id: `low-${p.id}`,
      severity: "warning",
      title: `${p.name} at or below reorder point`,
      subtitle: `SKU ${p.sku} — ${onHandTotals.get(p.id) ?? 0} on hand`,
      actionLabel: "Create requisition",
      actionHref: "/dashboard/procurement/requisitions/new",
    })
  }

  for (const s of delayedShipments) {
    const daysLate = Math.round((Date.now() - new Date(s.eta!).getTime()) / 86_400_000)
    alerts.push({
      id: `ship-${s.id}`,
      severity: "warning",
      title: "Shipment delayed",
      subtitle: `${s.originPort} → ${s.destPort} — ${daysLate} day(s) past ETA`,
      actionLabel: "View shipment",
      actionHref: `/dashboard/logistics/shipments/${s.id}`,
    })
  }

  for (const s of customsShipments) {
    alerts.push({
      id: `customs-ship-${s.id}`,
      severity: "critical",
      title: "Shipment needs customs action",
      subtitle: `${s.referenceNumber} — ${s.customsStatus?.replace(/_/g, " ").toLowerCase()}`,
      actionLabel: "View shipment",
      actionHref: `/dashboard/logistics/shipments/${s.id}`,
    })
  }

  for (const d of declarationsOnHold) {
    alerts.push({
      id: `customs-decl-${d.id}`,
      severity: "critical",
      title: "Customs declaration on hold",
      subtitle: `Declaration ${d.declarationNumber}`,
      actionLabel: "View declaration",
      actionHref: `/dashboard/logistics/customs/declarations/${d.id}`,
    })
  }

  // Rebalancing opportunities: a product low/out overall while a specific warehouse still holds units.
  const lowOrOutIds = new Set([...outOfStock, ...lowStock].map((p) => p.id))
  let imbalanceCount = 0
  for (const p of products) {
    if (imbalanceCount >= 3) break
    if (!lowOrOutIds.has(p.id)) continue
    for (const w of warehouses) {
      const qty = stockMap.get(`${p.id}:${w.id}`) ?? 0
      if (qty > 0) {
        alerts.push({
          id: `imbalance-${p.id}-${w.id}`,
          severity: "opportunity",
          title: "Inventory rebalancing recommended",
          subtitle: `${w.name} holds ${qty} unit(s) of ${p.name} — consider a transfer`,
          actionLabel: "Create transfer",
          actionHref: "/dashboard/inventory",
        })
        imbalanceCount++
        break
      }
    }
  }

  return NextResponse.json({ alerts })
})
