import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

/**
 * Current on-hand stock for a product, optionally scoped to one warehouse.
 * Counts only AVAILABLE stock (not quarantined or rejected) unless includeHeld.
 */
export async function getStockLevel(orgId: string, productId: string, warehouseId?: string, opts?: { includeHeld?: boolean }) {
  const db = tenantDb(orgId)
  const result = await db.inventoryTransaction.aggregate({
    where: { productId, ...(warehouseId ? { warehouseId } : {}), ...(opts?.includeHeld ? {} : { stockStatus: "AVAILABLE" }) },
    _sum: { qty: true },
  })
  return Number(result._sum.qty ?? 0)
}

/**
 * Current on-hand stock for several products at once, as one grouped query
 * instead of one getStockLevel() round trip per product — use this whenever
 * checking more than a single product (e.g. BOM/MRP explosion) to avoid an
 * N+1 of DB round trips.
 */
export async function getStockLevels(orgId: string, productIds: string[], warehouseId?: string, opts?: { includeHeld?: boolean }) {
  const db = tenantDb(orgId)
  const uniqueIds = [...new Set(productIds)]
  if (uniqueIds.length === 0) return new Map<string, number>()

  const rows = await db.inventoryTransaction.groupBy({
    by: ["productId"],
    where: { productId: { in: uniqueIds }, ...(warehouseId ? { warehouseId } : {}), ...(opts?.includeHeld ? {} : { stockStatus: "AVAILABLE" }) },
    _sum: { qty: true },
  })
  return new Map(rows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
}

/** Active (not yet released) reserved qty for several products at once — same batched-groupBy pattern as getStockLevels(). */
export async function getReservedQtys(orgId: string, productIds: string[], warehouseId?: string) {
  const db = tenantDb(orgId)
  const uniqueIds = [...new Set(productIds)]
  if (uniqueIds.length === 0) return new Map<string, number>()

  const rows = await db.stockReservation.groupBy({
    by: ["productId"],
    where: { productId: { in: uniqueIds }, status: "ACTIVE", ...(warehouseId ? { warehouseId } : {}) },
    _sum: { qty: true },
  })
  return new Map(rows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
}

export class InventoryError extends Error {}

/** Reserves stock for a specific purpose without moving it — blocked if it would exceed what's actually available (onHand - already reserved). */
export async function reserveStock(params: { orgId: string; userId: string; productId: string; warehouseId: string; qty: number; reason?: string }) {
  const db = tenantDb(params.orgId)
  const [onHand, reservedMap] = await Promise.all([
    getStockLevel(params.orgId, params.productId, params.warehouseId),
    getReservedQtys(params.orgId, [params.productId], params.warehouseId),
  ])
  const alreadyReserved = reservedMap.get(params.productId) ?? 0
  const available = onHand - alreadyReserved
  if (params.qty > available) {
    throw new InventoryError(`Only ${available} units available to reserve at this warehouse`)
  }

  const reservation = await db.stockReservation.create({
    data: {
      orgId: params.orgId,
      productId: params.productId,
      warehouseId: params.warehouseId,
      qty: params.qty,
      reason: params.reason || null,
      createdById: params.userId,
    },
  })

  await logAudit({ orgId: params.orgId, userId: params.userId, action: "reserve_stock", entityType: "StockReservation", entityId: reservation.id, after: reservation })
  return reservation
}

export async function releaseReservation(orgId: string, userId: string, reservationId: string) {
  const db = tenantDb(orgId)
  const reservation = await db.stockReservation.findUnique({ where: { id: reservationId } })
  if (!reservation) throw new InventoryError("Reservation not found")

  const updated = await db.stockReservation.update({
    where: { id: reservationId },
    data: { status: "RELEASED", releasedAt: new Date() },
  })

  await logAudit({ orgId, userId, action: "release_reservation", entityType: "StockReservation", entityId: reservationId, before: reservation, after: updated })
  return updated
}

/**
 * Posts an inventory transaction and, when it decreases stock, checks the
 * product's reorder point — if on-hand stock is now at or below it, creates
 * a notification and a draft Requisition (unless one is already open) so
 * procurement doesn't have to notice the shortfall manually.
 */
export async function postInventoryTransaction(params: {
  orgId: string
  userId: string
  productId: string
  warehouseId: string
  binId?: string
  type: "RECEIPT" | "ISSUE" | "ADJUSTMENT" | "TRANSFER" | "CYCLE_COUNT" | "DAMAGE" | "RETURN"
  qty: number
  referenceType?: string
  referenceId?: string
  transferRef?: string
  notes?: string
  /**
   * Base-currency unit cost. Give it on purchase receipts: the product's
   * moving-average cost is recalculated from it. Leave it out everywhere else
   * and the movement is valued at the current average (issues, transfers,
   * adjustments), which is what cost of goods sold is built from.
   */
  unitCost?: number
  lotNumber?: string | null
  expiryDate?: Date | null
  /** AVAILABLE by default; QUARANTINE for goods awaiting inspection, REJECTED for failed goods. */
  stockStatus?: "AVAILABLE" | "QUARANTINE" | "REJECTED"
}) {
  const db = tenantDb(params.orgId)

  const product = await db.product.findUnique({ where: { id: params.productId }, select: { avgCost: true, cost: true } })
  const avg = product?.avgCost != null ? Number(product.avgCost) : product?.cost != null ? Number(product.cost) : null
  if (params.qty > 0 && params.unitCost != null && params.type !== "TRANSFER") {
    const onHand = Math.max(0, await getStockLevel(params.orgId, params.productId, undefined, { includeHeld: true }))
    const newAvg = onHand > 0 && avg != null ? (onHand * avg + params.qty * params.unitCost) / (onHand + params.qty) : params.unitCost
    await db.product.update({ where: { id: params.productId }, data: { avgCost: Math.round(newAvg * 10000) / 10000 } })
  }
  const unitCost = params.unitCost ?? avg

  const transaction = await db.inventoryTransaction.create({
    data: {
      orgId: params.orgId,
      productId: params.productId,
      warehouseId: params.warehouseId,
      binId: params.binId,
      type: params.type,
      qty: params.qty,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      transferRef: params.transferRef,
      notes: params.notes,
      unitCost,
      lotNumber: params.lotNumber || null,
      expiryDate: params.expiryDate ?? null,
      stockStatus: params.stockStatus ?? "AVAILABLE",
      createdById: params.userId,
    },
  })

  await logAudit({
    orgId: params.orgId,
    userId: params.userId,
    action: "inventory_transaction",
    entityType: "InventoryTransaction",
    entityId: transaction.id,
    after: transaction,
  })

  if (params.qty < 0) {
    await checkReorderPoint(params.orgId, params.productId)
  }

  return transaction
}

async function checkReorderPoint(orgId: string, productId: string) {
  const db = tenantDb(orgId)
  const product = await db.product.findUnique({ where: { id: productId } })
  if (!product || product.reorderPoint == null) return

  const currentStock = await getStockLevel(orgId, productId)
  if (currentStock > product.reorderPoint) return

  const existingOpenRequisitionLine = await db.requisitionLine.findFirst({
    where: {
      productId,
      requisition: { status: { in: ["DRAFT", "PENDING_APPROVAL", "APPROVED"] } },
    },
  })
  if (existingOpenRequisitionLine) return // already being handled

  const admins = await db.user.findMany({ where: { status: "active" }, select: { id: true } })
  await db.notification.createMany({
    data: admins.map((u) => ({
      orgId,
      userId: u.id,
      type: "reorder_point",
      message: `${product.name} (${product.sku}) is at or below its reorder point (${currentStock} on hand, reorder at ${product.reorderPoint}). A draft requisition has been created.`,
    })),
  })

  const suggestedQty = (product.safetyStock ?? product.reorderPoint) * 2 || 10
  await db.requisition.create({
    data: {
      orgId,
      requestedById: admins[0]?.id ?? "",
      status: "DRAFT",
      department: "Inventory (auto-suggested)",
      currency: "USD",
      justification: `Auto-created: ${product.name} fell to or below its reorder point.`,
      lines: {
        create: [
          {
            productId,
            description: `Restock ${product.name}`,
            qty: suggestedQty,
            uom: product.uom,
            targetPrice: product.cost ?? undefined,
          },
        ],
      },
    },
  })
}
