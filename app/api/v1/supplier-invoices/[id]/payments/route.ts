import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { paymentSchema } from "@/lib/validations/commerce"
import { payableAmount, refreshPaymentStatus } from "@/lib/supplier-invoices"
import { round2 } from "@/lib/commerce"

type Params = { params: Promise<{ id: string }> }

/** Record a (partial) payment against a supplier invoice. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = paymentSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const invoice = await db.supplierInvoice.findUnique({ where: { id }, include: { creditNotes: { where: { status: { not: "CANCELLED" } } } } })
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  if (invoice.type !== "INVOICE" || invoice.status === "CANCELLED") {
    return NextResponse.json({ error: "Payments can only be recorded against an open invoice" }, { status: 400 })
  }
  const credited = invoice.creditNotes.reduce((s, c) => s + Number(c.amount), 0)
  const outstanding = round2(payableAmount(invoice) - credited - Number(invoice.amountPaid))
  if (data.amount > outstanding + 0.005) {
    return NextResponse.json({ error: `That's more than the ${outstanding.toFixed(2)} ${invoice.currency} still outstanding` }, { status: 400 })
  }
  const payment = await db.supplierPayment.create({
    data: {
      orgId,
      invoiceId: id,
      amount: data.amount,
      currency: invoice.currency,
      paidAt: new Date(data.paidAt),
      method: data.method,
      reference: data.reference || null,
      exchangeRate: data.exchangeRate ?? null,
      notes: data.notes || null,
      recordedByName: user.name,
    },
  })
  await refreshPaymentStatus(orgId, id)
  await logAudit({ orgId, userId: user.id, action: "pay", entityType: "SupplierInvoice", entityId: id, after: payment })
  return NextResponse.json(payment, { status: 201 })
})
