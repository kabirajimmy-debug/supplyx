import { tenantDb } from "@/lib/tenant-db"
import { getReservedQtys, getStockLevels, postInventoryTransaction } from "@/lib/inventory"
import { LotError, pickLots } from "@/lib/lots"

/**
 * Order-to-stock link: confirmed sales orders reserve stock, delivery notes
 * issue it. Reservations always equal what is still to be delivered (up to
 * what is available), so available-to-promise stays truthful.
 */

export class DeliveryError extends Error {}

export async function nextDeliveryNumber(orgId: string) {
  const db = tenantDb(orgId)
  const last = await db.deliveryNote.findFirst({ orderBy: { createdAt: "desc" }, select: { deliveryNumber: true } })
  const n = last ? Number(last.deliveryNumber.replace(/\D/g, "")) + 1 : 1
  return `DN-${String(n).padStart(5, "0")}`
}

/** The warehouse an order ships from: its own, else the organization's first warehouse. */
export async function orderWarehouseId(orgId: string, order: { shipFromWarehouseId: string | null }) {
  if (order.shipFromWarehouseId) return order.shipFromWarehouseId
  const wh = await tenantDb(orgId).warehouse.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } })
  return wh?.id ?? null
}

export interface Shortage {
  description: string
  needed: number
  reserved: number
}

/**
 * Re-reserve stock for everything still to be delivered on an order. Releases
 * the order's active reservations first, then reserves min(remaining, available)
 * per line. Returns the lines that could not be fully reserved.
 */
export async function syncOrderReservations(orgId: string, userId: string, orderId: string): Promise<Shortage[]> {
  const db = tenantDb(orgId)
  const order = await db.salesOrder.findUnique({ where: { id: orderId }, include: { lines: true } })
  if (!order) return []

  await db.stockReservation.updateMany({
    where: { salesOrderId: orderId, status: "ACTIVE" },
    data: { status: "RELEASED", releasedAt: new Date() },
  })
  if (!["CONFIRMED", "PARTIALLY_SHIPPED", "INVOICED"].includes(order.status)) return []

  const lines = order.lines.filter((l) => l.productId && Number(l.qty) - Number(l.deliveredQty) > 0)
  if (lines.length === 0) return []
  const warehouseId = await orderWarehouseId(orgId, order)
  if (!warehouseId) return lines.map((l) => ({ description: l.description, needed: Number(l.qty) - Number(l.deliveredQty), reserved: 0 }))

  const productIds = lines.map((l) => l.productId!)
  const [onHand, reserved] = await Promise.all([getStockLevels(orgId, productIds, warehouseId), getReservedQtys(orgId, productIds, warehouseId)])
  const available = new Map(productIds.map((p) => [p, Math.max(0, (onHand.get(p) ?? 0) - (reserved.get(p) ?? 0))]))

  const shortages: Shortage[] = []
  for (const l of lines) {
    const needed = Number(l.qty) - Number(l.deliveredQty)
    const free = available.get(l.productId!) ?? 0
    const qty = Math.min(needed, free)
    if (qty > 0) {
      await db.stockReservation.create({
        data: {
          orgId,
          productId: l.productId!,
          warehouseId,
          qty,
          reason: `Sales order ${order.orderNumber}`,
          salesOrderId: orderId,
          salesOrderLineId: l.id,
          createdById: userId,
        },
      })
      available.set(l.productId!, free - qty)
    }
    if (qty < needed) shortages.push({ description: l.description, needed, reserved: qty })
  }
  return shortages
}

export async function releaseOrderReservations(orgId: string, orderId: string) {
  await tenantDb(orgId).stockReservation.updateMany({
    where: { salesOrderId: orderId, status: "ACTIVE" },
    data: { status: "RELEASED", releasedAt: new Date() },
  })
}

/** SHIPPED when every line is fully delivered, PARTIALLY_SHIPPED when some is; INVOICED orders keep their status. */
export async function refreshOrderDeliveryStatus(orgId: string, orderId: string) {
  const db = tenantDb(orgId)
  const order = await db.salesOrder.findUnique({ where: { id: orderId }, include: { lines: true } })
  if (!order || ["CANCELLED", "DRAFT"].includes(order.status)) return order
  // An invoiced order reopens to partially shipped if a delivery is cancelled.
  const all = order.lines.every((l) => Number(l.deliveredQty) >= Number(l.qty))
  const some = order.lines.some((l) => Number(l.deliveredQty) > 0)
  let status: "SHIPPED" | "PARTIALLY_SHIPPED" | "CONFIRMED" | "INVOICED" = all ? "SHIPPED" : some ? "PARTIALLY_SHIPPED" : "CONFIRMED"
  if (all) {
    const invoiced = await db.salesInvoice.count({ where: { salesOrderId: orderId, type: "INVOICE", status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } } })
    if (invoiced > 0) status = "INVOICED"
  }
  return status === order.status ? order : db.salesOrder.update({ where: { id: orderId }, data: { status } })
}

export interface DeliveryInput {
  warehouseId?: string
  deliveryAddress?: string
  carrierName?: string
  vehicleNumber?: string
  driverName?: string
  driverPhone?: string
  trackingNumber?: string
  notes?: string
  lines: { salesOrderLineId: string; qty: number; lotNumber?: string; expiryDate?: string }[]
}

/** Create a delivery note: issue the stock, update delivered quantities, re-sync reservations. */
export async function createDelivery(orgId: string, userId: string, orderId: string, input: DeliveryInput) {
  const db = tenantDb(orgId)
  const order = await db.salesOrder.findUnique({ where: { id: orderId }, include: { lines: { include: { product: { select: { cost: true, avgCost: true, name: true, batchTracked: true } } } }, customer: true } })
  if (!order) throw new DeliveryError("Sales order not found")
  if (!["CONFIRMED", "PARTIALLY_SHIPPED", "INVOICED"].includes(order.status)) {
    throw new DeliveryError(order.status === "DRAFT" ? "Confirm the order before delivering it" : `Can't deliver an order that is ${order.status.toLowerCase()}`)
  }
  const warehouseId = input.warehouseId || (await orderWarehouseId(orgId, order))
  if (!warehouseId) throw new DeliveryError("Add a warehouse first; deliveries issue stock from a warehouse")

  const lines = input.lines.filter((l) => l.qty > 0)
  if (lines.length === 0) throw new DeliveryError("Enter a quantity to deliver on at least one line")

  // Validate quantities against what's left and what's physically available.
  const byId = new Map(order.lines.map((l) => [l.id, l]))
  const productIds = lines.map((l) => byId.get(l.salesOrderLineId)?.productId).filter((p): p is string => !!p)
  const [onHand, reservedAll, ownReserved] = await Promise.all([
    getStockLevels(orgId, productIds, warehouseId),
    getReservedQtys(orgId, productIds, warehouseId),
    db.stockReservation.groupBy({ by: ["productId"], where: { salesOrderId: orderId, status: "ACTIVE", warehouseId }, _sum: { qty: true } }),
  ])
  const own = new Map(ownReserved.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
  const wanted = new Map<string, number>()
  for (const l of lines) {
    const ol = byId.get(l.salesOrderLineId)
    if (!ol) throw new DeliveryError("A line doesn't belong to this order")
    const remaining = Number(ol.qty) - Number(ol.deliveredQty)
    if (l.qty > remaining + 1e-9) throw new DeliveryError(`${ol.description}: only ${remaining} left to deliver`)
    if (ol.productId) wanted.set(ol.productId, (wanted.get(ol.productId) ?? 0) + l.qty)
  }
  for (const [productId, qty] of wanted) {
    const free = (onHand.get(productId) ?? 0) - ((reservedAll.get(productId) ?? 0) - (own.get(productId) ?? 0))
    if (qty > free + 1e-9) {
      const name = order.lines.find((l) => l.productId === productId)?.description ?? "An item"
      throw new DeliveryError(`${name}: only ${Math.max(0, free)} available in this warehouse`)
    }
  }

  // Batch-tracked products ship first-expiry-first-out (or from the lot asked for); expired lots are never shipped.
  const picks = new Map<string, { lotNumber: string | null; expiryDate: Date | null; qty: number }[]>()
  const pickedFromLot = new Map<string, number>()
  for (const l of lines) {
    const ol = byId.get(l.salesOrderLineId)!
    if (!ol.productId || !ol.product?.batchTracked) continue
    try {
      const lotPicks = await pickLots(orgId, ol.productId, warehouseId, l.qty + (pickedFromLot.get(ol.productId) ?? 0), { productName: ol.description, lotNumber: l.lotNumber })
      // Several order lines for the same product: skip what earlier lines already took.
      let skip = pickedFromLot.get(ol.productId) ?? 0
      const mine: typeof lotPicks = []
      for (const p of lotPicks) {
        const used = Math.min(skip, p.qty)
        skip -= used
        if (p.qty - used > 1e-9) mine.push({ ...p, qty: Math.round((p.qty - used) * 10000) / 10000 })
      }
      picks.set(l.salesOrderLineId, mine)
      pickedFromLot.set(ol.productId, (pickedFromLot.get(ol.productId) ?? 0) + l.qty)
    } catch (e) {
      if (e instanceof LotError) throw new DeliveryError(e.message)
      throw e
    }
  }
  const lotLabel = (id: string) => {
    const p = picks.get(id)
    if (!p?.length) return null
    const named = p.filter((x) => x.lotNumber)
    return named.length ? named.map((x) => (p.length > 1 ? `${x.lotNumber} ×${x.qty}` : x.lotNumber)).join(", ") : null
  }
  const earliestExpiry = (id: string) => picks.get(id)?.map((x) => x.expiryDate).filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime())[0] ?? null

  const note = await db.deliveryNote.create({
    data: {
      orgId,
      deliveryNumber: await nextDeliveryNumber(orgId),
      salesOrderId: orderId,
      customerId: order.customerId,
      warehouseId,
      deliveryAddress: input.deliveryAddress || order.shippingAddress || order.customer.shippingAddress || order.customer.address,
      carrierName: input.carrierName || null,
      vehicleNumber: input.vehicleNumber || null,
      driverName: input.driverName || null,
      driverPhone: input.driverPhone || null,
      trackingNumber: input.trackingNumber || null,
      notes: input.notes || null,
      createdById: userId,
      lines: {
        create: lines.map((l) => {
          const ol = byId.get(l.salesOrderLineId)!
          return {
            salesOrderLineId: ol.id,
            productId: ol.productId,
            description: ol.description,
            qty: l.qty,
            uom: ol.uom,
            lotNumber: lotLabel(ol.id) ?? (l.lotNumber || null),
            expiryDate: earliestExpiry(ol.id) ?? (l.expiryDate ? new Date(l.expiryDate) : null),
            unitCost: ol.product?.avgCost ?? ol.product?.cost ?? null,
          }
        }),
      },
    },
    include: { lines: true },
  })

  for (const l of note.lines) {
    await db.salesOrderLine.update({ where: { id: l.salesOrderLineId }, data: { deliveredQty: { increment: l.qty } } })
    if (l.productId) {
      const lotPicks = picks.get(l.salesOrderLineId) ?? [{ lotNumber: null, expiryDate: null, qty: Number(l.qty) }]
      for (const p of lotPicks) {
        await postInventoryTransaction({
          orgId,
          userId,
          productId: l.productId,
          warehouseId,
          type: "ISSUE",
          qty: -p.qty,
          lotNumber: p.lotNumber,
          expiryDate: p.expiryDate,
          referenceType: "DeliveryNote",
          referenceId: note.id,
          notes: `Delivery ${note.deliveryNumber} for ${order.orderNumber}`,
        })
      }
    }
  }

  await refreshOrderDeliveryStatus(orgId, orderId)
  await syncOrderReservations(orgId, userId, orderId)
  return note
}

/** Cancel a delivery that was dispatched by mistake: stock goes back, delivered quantities are reduced. */
export async function cancelDelivery(orgId: string, userId: string, deliveryId: string) {
  const db = tenantDb(orgId)
  const note = await db.deliveryNote.findUnique({ where: { id: deliveryId }, include: { lines: true } })
  if (!note) throw new DeliveryError("Delivery note not found")
  if (note.status !== "DISPATCHED") throw new DeliveryError(note.status === "DELIVERED" ? "A delivered note can't be cancelled; record a customer return instead" : "Already cancelled")

  for (const l of note.lines) {
    await db.salesOrderLine.update({ where: { id: l.salesOrderLineId }, data: { deliveredQty: { decrement: l.qty } } })
  }
  // Put back exactly what was issued: same lots, same cost.
  const issued = await db.inventoryTransaction.findMany({ where: { referenceType: "DeliveryNote", referenceId: note.id, type: "ISSUE" } })
  for (const t of issued) {
    await postInventoryTransaction({
      orgId,
      userId,
      productId: t.productId,
      warehouseId: t.warehouseId,
      type: "ADJUSTMENT",
      qty: -Number(t.qty),
      unitCost: t.unitCost != null ? Number(t.unitCost) : undefined,
      lotNumber: t.lotNumber,
      expiryDate: t.expiryDate,
      referenceType: "DeliveryNote",
      referenceId: note.id,
      notes: `Delivery ${note.deliveryNumber} cancelled`,
    })
  }
  const updated = await db.deliveryNote.update({ where: { id: deliveryId }, data: { status: "CANCELLED" } })
  await refreshOrderDeliveryStatus(orgId, note.salesOrderId)
  await syncOrderReservations(orgId, userId, note.salesOrderId)
  return updated
}
