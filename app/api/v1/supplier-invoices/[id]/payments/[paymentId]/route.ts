import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { refreshPaymentStatus } from "@/lib/supplier-invoices"

type Params = { params: Promise<{ id: string; paymentId: string }> }

/** Remove a payment recorded in error. */
export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, paymentId } = await params
  const db = tenantDb(orgId)
  const payment = await db.supplierPayment.findUnique({ where: { id: paymentId } })
  if (!payment || payment.invoiceId !== id) return NextResponse.json({ error: "Payment not found" }, { status: 404 })
  await db.supplierPayment.delete({ where: { id: paymentId } })
  await refreshPaymentStatus(orgId, id)
  await logAudit({ orgId, userId: user.id, action: "delete-payment", entityType: "SupplierInvoice", entityId: id, before: payment })
  return NextResponse.json({ ok: true })
})
