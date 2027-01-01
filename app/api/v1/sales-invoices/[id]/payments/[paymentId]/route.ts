import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { refreshSalesInvoiceStatus } from "@/lib/sales"

type Params = { params: Promise<{ id: string; paymentId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, paymentId } = await params
  const db = tenantDb(orgId)
  const payment = await db.customerPayment.findUnique({ where: { id: paymentId } })
  if (!payment || payment.invoiceId !== id) return NextResponse.json({ error: "Payment not found" }, { status: 404 })
  await db.customerPayment.delete({ where: { id: paymentId } })
  await refreshSalesInvoiceStatus(orgId, id)
  await logAudit({ orgId, userId: user.id, action: "delete-payment", entityType: "SalesInvoice", entityId: id, before: payment })
  return NextResponse.json({ ok: true })
})
