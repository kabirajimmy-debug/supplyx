import { tenantDb } from "@/lib/tenant-db"
import { postInventoryTransaction } from "@/lib/inventory"
import { ApiUserError } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { nextSalesInvoiceNumber, salesInvoiceData, salesLinesData } from "@/lib/sales"
import { toDateInput } from "@/lib/commerce"
import { orderWarehouseId } from "@/lib/deliveries"

const r4 = (n: number) => Math.round(n * 10000) / 10000

async function nextNumber(orgId: string, prefix: "RMA" | "RTV") {
  const db = tenantDb(orgId)
  const last =
    prefix === "RMA"
      ? await db.customerReturn.findFirst({ orderBy: { createdAt: "desc" }, select: { returnNumber: true } })
      : await db.supplierReturn.findFirst({ orderBy: { createdAt: "desc" }, select: { returnNumber: true } })
  const n = last ? Number(last.returnNumber.replace(/\D/g, "")) || 0 : 0
  return `${prefix}-${String(n + 1).padStart(5, "0")}`
}

/* ---------------------------- Customer returns ---------------------------- */

export interface CustomerReturnInput {
  warehouseId?: string | null
  reason: string
  notes?: string | null
  lines: { salesOrderLineId: string; qty: number; condition: "RESALEABLE" | "DAMAGED"; lotNumber?: string | null }[]
}

export async function createCustomerReturn(orgId: string, userId: string, orderId: string, input: CustomerReturnInput) {
  const db = tenantDb(orgId)
  const order = await db.salesOrder.findUnique({
    where: { id: orderId },
    include: { lines: true, returns: { where: { status: "REQUESTED" }, include: { lines: true } } },
  })
  if (!order) throw new ApiUserError("Sales order not found", 404)
  const lines = input.lines.filter((l) => l.qty > 0)
  if (lines.length === 0) throw new ApiUserError("Enter a quantity to return on at least one line", 400)

  const pending = new Map<string, number>()
  for (const r of order.returns) for (const l of r.lines) pending.set(l.salesOrderLineId, (pending.get(l.salesOrderLineId) ?? 0) + Number(l.qty))
  const byId = new Map(order.lines.map((l) => [l.id, l]))
  for (const l of lines) {
    const ol = byId.get(l.salesOrderLineId)
    if (!ol) throw new ApiUserError("A line doesn't belong to this order", 400)
    const returnable = Number(ol.deliveredQty) - Number(ol.returnedQty) - (pending.get(ol.id) ?? 0)
    if (l.qty > returnable + 1e-9) throw new ApiUserError(`${ol.description}: only ${Math.max(0, returnable)} delivered and not yet returned`, 400)
  }
  const warehouseId = input.warehouseId || (await orderWarehouseId(orgId, order))
  if (!warehouseId) throw new ApiUserError("Choose the warehouse the goods come back to", 400)

  const created = await db.customerReturn.create({
    data: {
      orgId,
      returnNumber: await nextNumber(orgId, "RMA"),
      customerId: order.customerId,
      salesOrderId: order.id,
      warehouseId,
      reason: input.reason,
      notes: input.notes || null,
      createdById: userId,
      lines: {
        create: lines.map((l) => {
          const ol = byId.get(l.salesOrderLineId)!
          return { salesOrderLineId: ol.id, productId: ol.productId, description: ol.description, qty: l.qty, uom: ol.uom, condition: l.condition, lotNumber: l.lotNumber || null }
        }),
      },
    },
  })
  await logAudit({ orgId, userId, action: "create", entityType: "CustomerReturn", entityId: created.id, after: created })
  return created
}

/** Goods arrive back: restock at the cost they left at; resaleable goods are available again, damaged ones held as rejected. */
export async function receiveCustomerReturn(orgId: string, userId: string, returnId: string) {
  const db = tenantDb(orgId)
  const ret = await db.customerReturn.findUnique({ where: { id: returnId }, include: { lines: true, salesOrder: { select: { orderNumber: true } } } })
  if (!ret) throw new ApiUserError("Return not found", 404)
  if (ret.status !== "REQUESTED") throw new ApiUserError(`This return is already ${ret.status.toLowerCase()}`, 400)

  const deliveries = await db.deliveryNote.findMany({ where: { salesOrderId: ret.salesOrderId, status: { not: "CANCELLED" } }, select: { id: true } })
  const issues = await db.inventoryTransaction.findMany({
    where: { referenceType: "DeliveryNote", referenceId: { in: deliveries.map((d) => d.id) }, type: "ISSUE" },
    select: { productId: true, qty: true, unitCost: true, lotNumber: true, expiryDate: true },
  })

  for (const l of ret.lines) {
    if (l.productId) {
      const mine = issues.filter((t) => t.productId === l.productId && t.unitCost != null)
      const qty = mine.reduce((s, t) => s - Number(t.qty), 0)
      const unitCost = qty > 0 ? r4(mine.reduce((s, t) => s - Number(t.qty) * Number(t.unitCost), 0) / qty) : undefined
      const lot = l.lotNumber ? issues.find((t) => t.productId === l.productId && t.lotNumber === l.lotNumber) : undefined
      await postInventoryTransaction({
        orgId,
        userId,
        productId: l.productId,
        warehouseId: ret.warehouseId,
        type: "RETURN",
        qty: Number(l.qty),
        unitCost,
        lotNumber: l.lotNumber,
        expiryDate: lot?.expiryDate ?? null,
        stockStatus: l.condition === "DAMAGED" ? "REJECTED" : "AVAILABLE",
        referenceType: "CustomerReturn",
        referenceId: ret.id,
        notes: `Customer return ${ret.returnNumber} on ${ret.salesOrder.orderNumber}`,
      })
      if (unitCost != null) await db.customerReturnLine.update({ where: { id: l.id }, data: { unitCost } })
    }
    await db.salesOrderLine.update({ where: { id: l.salesOrderLineId }, data: { returnedQty: { increment: l.qty } } })
  }
  const updated = await db.customerReturn.update({ where: { id: returnId }, data: { status: "RECEIVED", receivedAt: new Date() } })
  await logAudit({ orgId, userId, action: "receive", entityType: "CustomerReturn", entityId: returnId, after: updated })
  return updated
}

/** Draft credit note for the returned lines at the prices they were sold at, against the order's invoice. */
export async function creditCustomerReturn(orgId: string, user: { id: string; name: string | null }, org: { currency: string; taxId: string | null }, returnId: string) {
  const db = tenantDb(orgId)
  const ret = await db.customerReturn.findUnique({ where: { id: returnId }, include: { lines: { include: { salesOrderLine: true } }, customer: { select: { taxId: true } } } })
  if (!ret) throw new ApiUserError("Return not found", 404)
  if (ret.status === "CANCELLED") throw new ApiUserError("This return is cancelled", 400)
  if (ret.creditNoteId) throw new ApiUserError("A credit note already exists for this return", 400)
  const invoice = await db.salesInvoice.findFirst({
    where: { salesOrderId: ret.salesOrderId, type: "INVOICE", status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } },
    orderBy: { issueDate: "desc" },
  })
  if (!invoice) throw new ApiUserError("The order has no issued invoice to credit. Issue the invoice first, or just receive the goods back.", 400)

  const lines = ret.lines.map((l) => ({
    productId: l.productId ?? undefined,
    description: `${l.description} (returned, ${ret.returnNumber})`,
    qty: Number(l.qty),
    unitPrice: Number(l.salesOrderLine.unitPrice),
    uom: l.uom ?? undefined,
    discountPercent: l.salesOrderLine.discountPercent !== null ? Number(l.salesOrderLine.discountPercent) : undefined,
    taxRatePercent: l.salesOrderLine.taxRatePercent !== null ? Number(l.salesOrderLine.taxRatePercent) : undefined,
    hsCode: l.salesOrderLine.hsCode ?? undefined,
    countryOfOrigin: l.salesOrderLine.countryOfOrigin ?? undefined,
  }))
  const input = {
    type: "CREDIT_NOTE" as const,
    customerId: ret.customerId,
    salesOrderId: ret.salesOrderId,
    creditedInvoiceId: invoice.id,
    currency: invoice.currency,
    exchangeRate: invoice.exchangeRate ? Number(invoice.exchangeRate) : undefined,
    issueDate: toDateInput(new Date()),
    customerReference: invoice.customerReference ?? undefined,
    notes: `Credit for goods returned under ${ret.returnNumber}: ${ret.reason}`,
    servedBy: user.name || undefined,
    lines,
  }
  const credit = await db.salesInvoice.create({
    data: {
      orgId,
      invoiceNumber: await nextSalesInvoiceNumber(orgId, "CREDIT_NOTE"),
      ...(await salesInvoiceData(orgId, org, input, ret.customer.taxId)),
      status: "DRAFT",
      lines: { create: salesLinesData(lines) },
    },
  })
  await db.customerReturn.update({ where: { id: returnId }, data: { creditNoteId: credit.id } })
  await logAudit({ orgId, userId: user.id, action: "credit", entityType: "CustomerReturn", entityId: returnId, after: { creditNoteId: credit.id } })
  return credit
}

export async function cancelCustomerReturn(orgId: string, userId: string, returnId: string) {
  const db = tenantDb(orgId)
  const ret = await db.customerReturn.findUnique({ where: { id: returnId } })
  if (!ret) throw new ApiUserError("Return not found", 404)
  if (ret.status !== "REQUESTED") throw new ApiUserError("Only a return that hasn't been received can be cancelled", 400)
  const updated = await db.customerReturn.update({ where: { id: returnId }, data: { status: "CANCELLED" } })
  await logAudit({ orgId, userId, action: "cancel", entityType: "CustomerReturn", entityId: returnId, after: updated })
  return updated
}

/* ---------------------------- Supplier returns ---------------------------- */

export interface SupplierReturnInput {
  warehouseId: string
  reason: string
  notes?: string | null
  lines: { poLineId: string; qty: number; fromStatus: "REJECTED" | "AVAILABLE"; lotNumber?: string | null }[]
}

export async function createSupplierReturn(orgId: string, userId: string, poId: string, input: SupplierReturnInput) {
  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({ where: { id: poId }, include: { lines: true, supplierReturns: { where: { status: { not: "CANCELLED" } }, include: { lines: true } } } })
  if (!po) throw new ApiUserError("Purchase order not found", 404)
  const lines = input.lines.filter((l) => l.qty > 0)
  if (lines.length === 0) throw new ApiUserError("Enter a quantity to return on at least one line", 400)
  const already = new Map<string, number>()
  for (const r of po.supplierReturns) for (const l of r.lines) already.set(l.poLineId, (already.get(l.poLineId) ?? 0) + Number(l.qty))
  const byId = new Map(po.lines.map((l) => [l.id, l]))
  for (const l of lines) {
    const pl = byId.get(l.poLineId)
    if (!pl) throw new ApiUserError("A line doesn't belong to this PO", 400)
    const returnable = Number(pl.receivedQty) - (already.get(pl.id) ?? 0)
    if (l.qty > returnable + 1e-9) throw new ApiUserError(`${pl.description}: only ${Math.max(0, returnable)} received and not yet returned`, 400)
  }
  const created = await db.supplierReturn.create({
    data: {
      orgId,
      returnNumber: await nextNumber(orgId, "RTV"),
      supplierId: po.supplierId,
      poId,
      warehouseId: input.warehouseId,
      reason: input.reason,
      notes: input.notes || null,
      createdById: userId,
      lines: {
        create: lines.map((l) => {
          const pl = byId.get(l.poLineId)!
          return { poLineId: pl.id, productId: pl.productId, description: pl.description, qty: l.qty, uom: pl.uom, fromStatus: l.fromStatus, lotNumber: l.lotNumber || null }
        }),
      },
    },
  })
  await logAudit({ orgId, userId, action: "create", entityType: "SupplierReturn", entityId: created.id, after: created })
  return created
}

/** Goods leave for the supplier: stock goes out of the chosen status (usually rejected) at the cost it came in at. */
export async function shipSupplierReturn(orgId: string, userId: string, returnId: string, info: { carrierName?: string | null; trackingNumber?: string | null }) {
  const db = tenantDb(orgId)
  const ret = await db.supplierReturn.findUnique({ where: { id: returnId }, include: { lines: true, po: { select: { poNumber: true } } } })
  if (!ret) throw new ApiUserError("Return not found", 404)
  if (ret.status !== "DRAFT") throw new ApiUserError(`This return is already ${ret.status.toLowerCase()}`, 400)

  for (const l of ret.lines) {
    if (!l.productId) continue
    const held = await db.inventoryTransaction.aggregate({
      where: { productId: l.productId, warehouseId: ret.warehouseId, stockStatus: l.fromStatus, ...(l.lotNumber ? { lotNumber: l.lotNumber } : {}) },
      _sum: { qty: true },
    })
    const have = Number(held._sum.qty ?? 0)
    if (have + 1e-9 < Number(l.qty)) {
      throw new ApiUserError(`${l.description}: only ${Math.max(0, have)} ${l.fromStatus === "REJECTED" ? "rejected" : "available"}${l.lotNumber ? ` in lot ${l.lotNumber}` : ""} in this warehouse`, 400)
    }
  }
  for (const l of ret.lines) {
    if (!l.productId) continue
    const receipts = await db.goodsReceiptLine.findMany({ where: { poLineId: l.poLineId, unitCost: { not: null } }, select: { qtyReceived: true, unitCost: true, expiryDate: true, lotNumber: true } })
    const qty = receipts.reduce((s, g) => s + Number(g.qtyReceived), 0)
    const unitCost = qty > 0 ? r4(receipts.reduce((s, g) => s + Number(g.qtyReceived) * Number(g.unitCost), 0) / qty) : undefined
    await postInventoryTransaction({
      orgId,
      userId,
      productId: l.productId,
      warehouseId: ret.warehouseId,
      type: "RETURN",
      qty: -Number(l.qty),
      unitCost,
      lotNumber: l.lotNumber,
      expiryDate: l.lotNumber ? (receipts.find((g) => g.lotNumber === l.lotNumber)?.expiryDate ?? null) : null,
      stockStatus: l.fromStatus as "REJECTED" | "AVAILABLE",
      referenceType: "SupplierReturn",
      referenceId: ret.id,
      notes: `Return to supplier ${ret.returnNumber} on ${ret.po.poNumber}`,
    })
    if (unitCost != null) await db.supplierReturnLine.update({ where: { id: l.id }, data: { unitCost } })
  }
  const updated = await db.supplierReturn.update({
    where: { id: returnId },
    data: { status: "SHIPPED", shippedAt: new Date(), carrierName: info.carrierName || null, trackingNumber: info.trackingNumber || null },
  })
  await logAudit({ orgId, userId, action: "ship", entityType: "SupplierReturn", entityId: returnId, after: updated })
  return updated
}

export async function markSupplierReturnCredited(orgId: string, userId: string, returnId: string, reference: string) {
  const db = tenantDb(orgId)
  const ret = await db.supplierReturn.findUnique({ where: { id: returnId } })
  if (!ret) throw new ApiUserError("Return not found", 404)
  if (ret.status !== "SHIPPED") throw new ApiUserError("Ship the return before recording the supplier's credit", 400)
  const updated = await db.supplierReturn.update({ where: { id: returnId }, data: { status: "CREDITED", creditReference: reference, creditedAt: new Date() } })
  await logAudit({ orgId, userId, action: "credited", entityType: "SupplierReturn", entityId: returnId, after: updated })
  return updated
}

export async function cancelSupplierReturn(orgId: string, userId: string, returnId: string) {
  const db = tenantDb(orgId)
  const ret = await db.supplierReturn.findUnique({ where: { id: returnId } })
  if (!ret) throw new ApiUserError("Return not found", 404)
  if (ret.status !== "DRAFT") throw new ApiUserError("Only a return that hasn't shipped can be cancelled", 400)
  const updated = await db.supplierReturn.update({ where: { id: returnId }, data: { status: "CANCELLED" } })
  await logAudit({ orgId, userId, action: "cancel", entityType: "SupplierReturn", entityId: returnId, after: updated })
  return updated
}
