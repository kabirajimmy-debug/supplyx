import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

/**
 * 3-way match: PO line vs cumulative Goods Receipt qty vs cumulative
 * Supplier Invoice qty/price for that line. A line only matches when all
 * three agree; any PO with a mismatched line is flagged for review.
 */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id: poId } = await params

  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({
    where: { id: poId },
    include: {
      lines: { include: { invoiceLines: { include: { invoice: true } } } },
    },
  })
  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })

  const lines = po.lines.map((line) => {
    const orderedQty = Number(line.qty)
    const receivedQty = Number(line.receivedQty)
    const invoicedQty = line.invoiceLines.reduce((sum, il) => sum + Number(il.qty), 0)
    const invoicedPrices = line.invoiceLines.map((il) => Number(il.unitPrice))
    const priceMatches = invoicedPrices.every((p) => Math.abs(p - Number(line.unitPrice)) < 0.01)

    let status: "MATCHED" | "PARTIAL" | "MISMATCHED" = "PARTIAL"
    if (invoicedQty === 0) status = "PARTIAL"
    else if (receivedQty === orderedQty && invoicedQty === orderedQty && priceMatches) status = "MATCHED"
    else status = "MISMATCHED"

    return {
      poLineId: line.id,
      description: line.description,
      orderedQty,
      receivedQty,
      invoicedQty,
      unitPrice: Number(line.unitPrice),
      priceMatches,
      status,
    }
  })

  const overallStatus = lines.some((l) => l.status === "MISMATCHED")
    ? "MISMATCHED"
    : lines.every((l) => l.status === "MATCHED")
      ? "MATCHED"
      : "PARTIAL"

  return NextResponse.json({ poId, poNumber: po.poNumber, overallStatus, lines })
})
