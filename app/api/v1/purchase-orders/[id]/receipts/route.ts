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
  const po = await db.purchaseOrder.findUnique({ where: { id: poId }, include: { lines: true } })
  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (!["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)) {
    return NextResponse.json({ error: "This PO is not open for receiving" }, { status: 400 })
  }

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
      notes: data.notes,
      lines: {
        create: data.lines.map((line) => ({
          poLineId: line.poLineId,
          qtyReceived: line.qtyReceived,
          condition: line.condition,
          unitCost: unitCostOf(line.poLineId),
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
          referenceType: "PurchaseOrder",
          referenceId: poId,
          notes: `Goods receipt against ${po.poNumber}`,
        })
      }
    })
  )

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
  return NextResponse.json(receipt, { status: 201 })
})
