import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { goodsReceiptSchema } from "@/lib/validations/procurement"
import { postInventoryTransaction } from "@/lib/inventory"
import { netUnitPrice, poBaseRate } from "@/lib/costing"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: poId } = await params
  const body = await request.json()
  const data = goodsReceiptSchema.parse(body)

  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({ where: { id: poId }, include: { lines: { include: { product: { select: { name: true, batchTracked: true, inspectOnReceipt: true } } } } } })
  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (!["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)) {
    return NextResponse.json({ error: "This PO is not open for receiving" }, { status: 400 })
  }

  // Batch-tracked products need a lot number. Products that need a goods-in
  // inspection (flagged on the product, or covered by an incoming inspection
  // plan) arrive in quarantine; goods received damaged are held as rejected.
  // Neither can be reserved or shipped until released.
  const lineById = new Map(po.lines.map((l) => [l.id, l]))
  for (const line of data.lines) {
    const l = lineById.get(line.poLineId)
    if (l?.product?.batchTracked && line.qtyReceived > 0 && !line.lotNumber) {
      return NextResponse.json({ error: `${l.product.name} is batch-tracked: enter its lot number` }, { status: 400 })
    }
  }
  const productIds = po.lines.map((l) => l.productId).filter((x): x is string => !!x)
  const plans = await db.inspectionPlan.findMany({ where: { appliesTo: "INCOMING", productId: { in: productIds } }, select: { id: true, productId: true } })
  const needsInspection = (poLineId: string) => {
    const l = lineById.get(poLineId)
    return !!l?.productId && (!!l.product?.inspectOnReceipt || plans.some((p) => p.productId === l.productId))
  }
  const statusOf = (line: { poLineId: string; condition?: string }) =>
    line.condition === "damaged" ? ("REJECTED" as const) : needsInspection(line.poLineId) ? ("QUARANTINE" as const) : ("AVAILABLE" as const)
  const expiry = (v?: string | null) => (v ? new Date(`${v.slice(0, 10)}T00:00:00.000Z`) : null)

  // Receipts are costed at the PO price in the base currency; that feeds the
  // product's moving-average cost. Without a known rate the stock still moves
  // but the receipt isn't costed (and the average is left as it was).
  const baseRate = await poBaseRate(orgId, po)
  const unitCostOf = (poLineId: string) => {
    const l = po.lines.find((x) => x.id === poLineId)
    return l && baseRate != null ? Math.round(netUnitPrice(l) * baseRate * 10000) / 10000 : undefined
  }

  const receipt = await db.goodsReceipt.create({
    data: {
      orgId,
      poId,
      receivedById: user.id,
      warehouseId: data.warehouseId,
      notes: data.notes,
      lines: {
        create: data.lines.map((line) => ({
          poLineId: line.poLineId,
          qtyReceived: line.qtyReceived,
          condition: line.condition,
          unitCost: unitCostOf(line.poLineId),
          lotNumber: line.lotNumber || null,
          expiryDate: expiry(line.expiryDate),
          qcStatus: statusOf(line) === "QUARANTINE" ? "PENDING" : statusOf(line) === "REJECTED" ? "REJECTED" : "NONE",
          qtyRejected: statusOf(line) === "REJECTED" ? line.qtyReceived : null,
        })),
      },
    },
    include: { lines: true },
  })

  // Update each PO line's cumulative received qty and post real inventory
  // receipts (goods physically arriving raises on-hand stock — this is the
  // Shipment/PO Arrival -> Goods Receipt -> Available Inventory link). Lines
  // touch distinct PO lines/products, so they're independent — run them
  // together instead of paying a DB round trip per line, serially.
  await Promise.all(
    data.lines.map(async (line) => {
      const poLine = po.lines.find((l) => l.id === line.poLineId)
      if (!poLine) return
      await db.pOLine.update({
        where: { id: line.poLineId },
        data: { receivedQty: Number(poLine.receivedQty) + line.qtyReceived },
      })

      if (poLine.productId && line.qtyReceived > 0) {
        await postInventoryTransaction({
          orgId,
          userId: user.id,
          productId: poLine.productId,
          warehouseId: data.warehouseId,
          type: "RECEIPT",
          qty: line.qtyReceived,
          unitCost: unitCostOf(line.poLineId),
          lotNumber: line.lotNumber || null,
          expiryDate: expiry(line.expiryDate),
          stockStatus: statusOf(line),
          referenceType: "PurchaseOrder",
          referenceId: poId,
          notes: `Goods receipt against ${po.poNumber}`,
        })
      }
    })
  )

  const quarantined = data.lines.filter((l) => l.qtyReceived > 0 && statusOf(l) === "QUARANTINE")
  if (quarantined.length > 0) {
    const planId = plans.find((p) => quarantined.some((q) => lineById.get(q.poLineId)?.productId === p.productId))?.id ?? null
    await db.inspection.create({
      data: { orgId, planId, type: "INCOMING", referenceType: "GoodsReceipt", referenceId: receipt.id, result: "PENDING", inspectedById: user.id, notes: `Goods-in inspection for ${po.poNumber}` },
    })
  }

  // Goods have arrived: shipments the supplier announced are now received.
  await db.advanceShippingNotice.updateMany({ where: { poId, status: "IN_TRANSIT" }, data: { status: "RECEIVED" } })

  const refreshedLines = await db.pOLine.findMany({ where: { poId } })
  const fullyReceived = refreshedLines.every((l) => Number(l.receivedQty) >= Number(l.qty))
  const partiallyReceived = refreshedLines.some((l) => Number(l.receivedQty) > 0)

  const updatedPo = await db.purchaseOrder.update({
    where: { id: poId },
    data: { status: fullyReceived ? "RECEIVED" : partiallyReceived ? "PARTIALLY_RECEIVED" : po.status },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "receive",
    entityType: "PurchaseOrder",
    entityId: poId,
    after: { receiptId: receipt.id, poStatus: updatedPo.status },
  })

  await invalidateTag(orgId, "purchase-orders")
  await invalidateTag(orgId, "products")
  return NextResponse.json({ ...receipt, quarantined: quarantined.length }, { status: 201 })
})
