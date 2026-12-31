import { z } from "zod"
import { integrationRoute } from "@/lib/integrations/auth"
import { parseQuery } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const query = z.object({
  warehouseId: z.string().optional(),
  productId: z.string().optional(),
  sku: z.string().optional(),
})

/**
 * Stock on hand per product and warehouse (the sum of the inventory ledger),
 * with the quantity currently reserved. Not paginated: one row per
 * product × warehouse that has ever held stock.
 */
export const GET = integrationRoute("inventory:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const db = tenantDb(orgId)

  let productId = q.productId
  if (!productId && q.sku) {
    const product = await db.product.findFirst({ where: { sku: q.sku }, select: { id: true } })
    if (!product) return { data: [] }
    productId = product.id
  }
  const where = { ...(productId ? { productId } : {}), ...(q.warehouseId ? { warehouseId: q.warehouseId } : {}) }

  const [onHand, reserved] = await Promise.all([
    db.inventoryTransaction.groupBy({ by: ["productId", "warehouseId"], where, _sum: { qty: true } }),
    db.stockReservation.groupBy({ by: ["productId", "warehouseId"], where: { ...where, status: "ACTIVE" }, _sum: { qty: true } }),
  ])
  const [products, warehouses] = await Promise.all([
    db.product.findMany({ where: { id: { in: [...new Set(onHand.map((r) => r.productId))] } }, select: { id: true, sku: true, name: true, uom: true, reorderPoint: true } }),
    db.warehouse.findMany({ where: { id: { in: [...new Set(onHand.map((r) => r.warehouseId))] } }, select: { id: true, name: true, warehouseCode: true } }),
  ])
  const productById = new Map(products.map((p) => [p.id, p]))
  const warehouseById = new Map(warehouses.map((w) => [w.id, w]))
  const reservedByKey = new Map(reserved.map((r) => [`${r.productId}:${r.warehouseId}`, Number(r._sum.qty ?? 0)]))

  const data = onHand
    .map((row) => {
      const product = productById.get(row.productId)
      const warehouse = warehouseById.get(row.warehouseId)
      const quantityOnHand = Number(row._sum.qty ?? 0)
      const quantityReserved = reservedByKey.get(`${row.productId}:${row.warehouseId}`) ?? 0
      return {
        productId: row.productId,
        sku: product?.sku ?? null,
        productName: product?.name ?? null,
        uom: product?.uom ?? null,
        warehouseId: row.warehouseId,
        warehouseName: warehouse?.name ?? null,
        warehouseCode: warehouse?.warehouseCode ?? null,
        quantityOnHand,
        quantityReserved,
        quantityAvailable: quantityOnHand - quantityReserved,
        reorderPoint: product?.reorderPoint ?? null,
      }
    })
    .sort((a, b) => (a.sku ?? "").localeCompare(b.sku ?? "") || (a.warehouseName ?? "").localeCompare(b.warehouseName ?? ""))

  return { data, asOf: new Date().toISOString() }
})
