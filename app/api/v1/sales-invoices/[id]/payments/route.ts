import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { paymentSchema } from "@/lib/validations/commerce"
import { refreshSalesInvoiceStatus } from "@/lib/sales"
import { round2 } from "@/lib/commerce"

type Params = { params: Promise<{ id: string }> }

/** Record a customer payment (full or partial) against an issued invoice. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = paymentSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const inv = await db.salesInvoice.findUnique({ where: { id }, include: { creditNotes: { where: { status: { in: ["ISSUED", "PAID", "PARTIALLY_PAID"] } } } } })
  if (!inv) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  if (inv.type !== "INVOICE" || !["ISSUED", "PARTIALLY_PAID"].includes(inv.status)) {
    return NextResponse.json({ error: "Payments can only be recorded against an issued, unpaid invoice" }, { status: 400 })
  }
  const credited = inv.creditNotes.reduce((s, c) => s + Number(c.total), 0)
  const outstanding = round2(Number(inv.total) - credited - Number(inv.amountPaid))
  if (data.amount > outstanding + 0.005) {
    return NextResponse.json({ error: `That's more than the ${outstanding.toFixed(2)} ${inv.currency} outstanding` }, { status: 400 })
  }
  const payment = await db.customerPayment.create({
    data: {
      orgId,
      invoiceId: id,
      amount: data.amount,
      currency: inv.currency,
      paidAt: new Date(data.paidAt),
      method: data.method,
      reference: data.reference || null,
      exchangeRate: data.exchangeRate ?? null,
      notes: data.notes || null,
      recordedByName: user.name,
    },
  })
  await refreshSalesInvoiceStatus(orgId, id)
  await logAudit({ orgId, userId: user.id, action: "payment", entityType: "SalesInvoice", entityId: id, after: payment })
  return NextResponse.json(payment, { status: 201 })
})
