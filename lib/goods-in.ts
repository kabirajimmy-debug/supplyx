import { tenantDb } from "@/lib/tenant-db"
import { postInventoryTransaction } from "@/lib/inventory"
import { ApiUserError } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"

export interface ReleaseInput {
  notes?: string | null
  lines: { lineId: string; qtyAccepted: number; qtyRejected: number }[]
}

/**
 * Records the goods-in inspection of a receipt: accepted quantities move from
 * quarantine to available stock, rejected ones to rejected stock (to return to
 * the supplier or write off), and rejects raise a non-conformance against the supplier.
 */
export async function releaseReceipt(orgId: string, userId: string, receiptId: string, input: ReleaseInput) {
  const db = tenantDb(orgId)
  const receipt = await db.goodsReceipt.findUnique({
    where: { id: receiptId },
    include: { lines: { include: { poLine: { select: { productId: true, description: true, uom: true } } } }, po: { select: { id: true, poNumber: true, supplierId: true } } },
  })
  if (!receipt) throw new ApiUserError("Goods receipt not found", 404)
  if (!receipt.warehouseId) throw new ApiUserError("This receipt has no warehouse recorded", 400)
  const pending = receipt.lines.filter((l) => l.qcStatus === "PENDING")
  if (pending.length === 0) throw new ApiUserError("Nothing on this receipt is waiting for inspection", 400)

  const decided = new Map(input.lines.map((l) => [l.lineId, l]))
  for (const l of pending) {
    const d = decided.get(l.id)
    if (!d) throw new ApiUserError(`Decide on ${l.poLine.description}`, 400)
    if (d.qtyAccepted < 0 || d.qtyRejected < 0 || Math.abs(d.qtyAccepted + d.qtyRejected - Number(l.qtyReceived)) > 1e-6) {
      throw new ApiUserError(`${l.poLine.description}: accepted plus rejected must equal the ${Number(l.qtyReceived)} received`, 400)
    }
  }

  const transferRef = `qc:${receipt.id}`
  let rejectedTotal = 0
  for (const l of pending) {
    const d = decided.get(l.id)!
    const productId = l.poLine.productId
    if (productId) {
      const common = { orgId, userId, productId, warehouseId: receipt.warehouseId, type: "TRANSFER" as const, lotNumber: l.lotNumber, expiryDate: l.expiryDate, unitCost: l.unitCost != null ? Number(l.unitCost) : undefined, referenceType: "GoodsReceipt", referenceId: receipt.id, transferRef }
      await postInventoryTransaction({ ...common, qty: -Number(l.qtyReceived), stockStatus: "QUARANTINE", notes: `Inspection of ${receipt.po.poNumber}: out of quarantine` })
      if (d.qtyAccepted > 0) await postInventoryTransaction({ ...common, qty: d.qtyAccepted, stockStatus: "AVAILABLE", notes: `Inspection of ${receipt.po.poNumber}: accepted` })
      if (d.qtyRejected > 0) await postInventoryTransaction({ ...common, qty: d.qtyRejected, stockStatus: "REJECTED", notes: `Inspection of ${receipt.po.poNumber}: rejected` })
    }
    rejectedTotal += d.qtyRejected
    await db.goodsReceiptLine.update({
      where: { id: l.id },
      data: { qtyAccepted: d.qtyAccepted, qtyRejected: d.qtyRejected, qcStatus: d.qtyRejected === 0 ? "RELEASED" : d.qtyAccepted === 0 ? "REJECTED" : "PARTIAL" },
    })
  }

  const inspection = await db.inspection.findFirst({ where: { referenceType: "GoodsReceipt", referenceId: receipt.id, result: "PENDING" } })
  const result = rejectedTotal > 0 ? "FAIL" : "PASS"
  const saved = inspection
    ? await db.inspection.update({ where: { id: inspection.id }, data: { result, inspectedById: userId, notes: input.notes || inspection.notes } })
    : await db.inspection.create({ data: { orgId, type: "INCOMING", referenceType: "GoodsReceipt", referenceId: receipt.id, result, inspectedById: userId, notes: input.notes || null } })

  if (rejectedTotal > 0) {
    for (const l of pending) {
      const d = decided.get(l.id)!
      if (d.qtyRejected <= 0) continue
      await db.nonConformance.create({
        data: {
          orgId,
          inspectionId: saved.id,
          supplierId: receipt.po.supplierId,
          productId: l.poLine.productId,
          severity: d.qtyAccepted === 0 ? "HIGH" : "MEDIUM",
          description: `${d.qtyRejected} ${l.poLine.uom ?? ""} of ${l.poLine.description}${l.lotNumber ? ` (lot ${l.lotNumber})` : ""} rejected at goods-in on ${receipt.po.poNumber}.${input.notes ? ` ${input.notes}` : ""}`.replace(/\s+/g, " "),
        },
      })
    }
  }
  await logAudit({ orgId, userId, action: "inspect", entityType: "GoodsReceipt", entityId: receipt.id, after: { result, lines: input.lines } })
  return { result, inspectionId: saved.id }
}

/** Receipts with goods waiting in quarantine. */
export async function pendingInspections(orgId: string) {
  const db = tenantDb(orgId)
  const receipts = await db.goodsReceipt.findMany({
    where: { lines: { some: { qcStatus: "PENDING" } } },
    orderBy: { receivedAt: "asc" },
    include: {
      po: { select: { id: true, poNumber: true, supplier: { select: { name: true } } } },
      warehouse: { select: { name: true } },
      receivedBy: { select: { name: true } },
      lines: { where: { qcStatus: "PENDING" }, include: { poLine: { select: { description: true, uom: true, product: { select: { sku: true } } } } } },
    },
  })
  return receipts
}
