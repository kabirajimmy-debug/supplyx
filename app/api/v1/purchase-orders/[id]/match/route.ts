import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { PRICE_TOLERANCE_PERCENT, QTY_TOLERANCE_PERCENT } from "@/lib/supplier-invoices"

type Params = { params: Promise<{ id: string }> }

/**
 * 3-way match: PO line vs cumulative Goods Receipt qty vs cumulative
 * Supplier Invoice qty/price for that line (net of credit notes). A line
 * matches when all three agree within the tolerances in
 * lib/supplier-invoices.ts; invoicing more than was received, or at a price
 * outside the tolerance, flags the line as mismatched.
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
    // Cancelled invoices don't count; credit notes reduce the invoiced quantity.
    const live = line.invoiceLines.filter((il) => il.invoice.status !== "CANCELLED")
    const invoicedQty = live.reduce((sum, il) => sum + (il.invoice.type === "CREDIT_NOTE" ? -1 : 1) * Number(il.qty), 0)
    const poPrice = Number(line.unitPrice)
    const priceMatches = live
      .filter((il) => il.invoice.type === "INVOICE")
      .every((il) => (poPrice === 0 ? Number(il.unitPrice) === 0 : (Math.abs(Number(il.unitPrice) - poPrice) / poPrice) * 100 <= PRICE_TOLERANCE_PERCENT))
    const tolerance = orderedQty * (QTY_TOLERANCE_PERCENT / 100)
    const close = (a: number, b: number) => Math.abs(a - b) <= tolerance + 1e-9

    let status: "MATCHED" | "PARTIAL" | "MISMATCHED" = "PARTIAL"
    if (invoicedQty <= 0) status = "PARTIAL"
    else if (!priceMatches || invoicedQty > receivedQty + tolerance + 1e-9) status = "MISMATCHED"
    else if (close(receivedQty, orderedQty) && close(invoicedQty, orderedQty)) status = "MATCHED"
    else status = "PARTIAL"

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
