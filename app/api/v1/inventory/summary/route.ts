import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

/**
 * Everything here is computed live from real rows — nothing is
 * pre-aggregated or fabricated. Value = onHand * product.cost (skipped
 * when cost is unset, never assumed). "Expiring soon" and bin-level
 * location are deliberately NOT included: this app has no batch/expiry or
 * per-product current-bin tracking yet, and a control tower should never
 * show a number it can't actually back up.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [products, stockByProductWarehouse, reservedByProductWarehouse, openPoLines, warehouses, delayedShipments] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, sku: true, name: true, uom: true, reorderPoint: true, safetyStock: true, cost: true },
    }),
    db.inventoryTransaction.groupBy({ by: ["productId", "warehouseId"], _sum: { qty: true } }),
    db.stockReservation.groupBy({ by: ["productId", "warehouseId"], where: { status: "ACTIVE" }, _sum: { qty: true } }),
    db.pOLine.findMany({
      where: { po: { status: { in: ["APPROVED", "SENT", "PARTIALLY_RECEIVED"] } } },
      select: { productId: true, qty: true, receivedQty: true },
    }),
    db.warehouse.findMany({ select: { id: true, name: true, country: true } }),
    db.shipment.count({ where: { eta: { lt: new Date() }, status: { not: "DELIVERED" } } }),
  ])

  const stockMap = new Map(stockByProductWarehouse.map((s) => [`${s.productId}:${s.warehouseId}`, Number(s._sum.qty ?? 0)]))
  const reservedMap = new Map(reservedByProductWarehouse.map((r) => [`${r.productId}:${r.warehouseId}`, Number(r._sum.qty ?? 0)]))

  const onHandTotals = new Map<string, number>()
  const reservedTotals = new Map<string, number>()
  for (const s of stockByProductWarehouse) {
    onHandTotals.set(s.productId, (onHandTotals.get(s.productId) ?? 0) + Number(s._sum.qty ?? 0))
  }
  for (const r of reservedByProductWarehouse) {
    reservedTotals.set(r.productId, (reservedTotals.get(r.productId) ?? 0) + Number(r._sum.qty ?? 0))
  }

  const inTransitMap = new Map<string, number>()
  for (const line of openPoLines) {
    if (!line.productId) continue
    const outstanding = Number(line.qty) - Number(line.receivedQty)
    if (outstanding <= 0) continue
    inTransitMap.set(line.productId, (inTransitMap.get(line.productId) ?? 0) + outstanding)
  }

  const rows = products.map((p) => {
    const onHand = onHandTotals.get(p.id) ?? 0
    const reserved = reservedTotals.get(p.id) ?? 0
    const available = onHand - reserved
    const inTransit = inTransitMap.get(p.id) ?? 0
    const value = p.cost != null ? onHand * Number(p.cost) : null
    let status: "OUT_OF_STOCK" | "LOW_STOCK" | "OVERSTOCK" | "IN_STOCK" = "IN_STOCK"
    if (onHand <= 0) status = "OUT_OF_STOCK"
    else if (p.reorderPoint != null && onHand <= p.reorderPoint) status = "LOW_STOCK"
    else if (p.safetyStock != null && onHand > p.safetyStock * 3) status = "OVERSTOCK"

    return { productId: p.id, sku: p.sku, name: p.name, uom: p.uom, onHand, reserved, available, inTransit, reorderPoint: p.reorderPoint, value, status }
  })

  const totalValue = rows.reduce((sum, r) => sum + (r.value ?? 0), 0)
  const totalAvailable = rows.reduce((sum, r) => sum + r.available, 0)
  const totalReserved = rows.reduce((sum, r) => sum + r.reserved, 0)
  const totalInTransit = rows.reduce((sum, r) => sum + r.inTransit, 0)

  const byWarehouse = warehouses.map((w) => {
    let onHand = 0
    let reserved = 0
    for (const p of products) {
      onHand += stockMap.get(`${p.id}:${w.id}`) ?? 0
      reserved += reservedMap.get(`${p.id}:${w.id}`) ?? 0
    }
    const available = onHand - reserved
    return { warehouseId: w.id, name: w.name, country: w.country, onHand, reserved, available }
  })

  // Honest, explainable signal — not a forecast: a product is globally
  // LOW/OUT_OF_STOCK, but a specific warehouse is still holding units of it.
  const imbalances = rows
    .filter((r) => r.status === "LOW_STOCK" || r.status === "OUT_OF_STOCK")
    .flatMap((r) =>
      warehouses
        .map((w) => ({ warehouse: w, qty: stockMap.get(`${r.productId}:${w.id}`) ?? 0 }))
        .filter((w) => w.qty > 0)
        .map((w) => ({ productId: r.productId, sku: r.sku, name: r.name, warehouseName: w.warehouse.name, qty: w.qty }))
    )

  return NextResponse.json({
    rows,
    byWarehouse,
    imbalances,
    totals: {
      outOfStock: rows.filter((r) => r.status === "OUT_OF_STOCK").length,
      lowStock: rows.filter((r) => r.status === "LOW_STOCK").length,
      overstock: rows.filter((r) => r.status === "OVERSTOCK").length,
      inStock: rows.filter((r) => r.status === "IN_STOCK").length,
      totalSkus: products.length,
      totalValue,
      totalAvailable,
      totalReserved,
      totalInTransit,
      delayedShipments,
    },
  })
})
