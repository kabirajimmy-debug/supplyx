import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { refreshPaymentStatus } from "@/lib/supplier-invoices"

type Params = { params: Promise<{ id: string }> }

/** Cancel an unpaid invoice (kept for the audit trail, excluded from totals). */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const before = await db.supplierInvoice.findUnique({ where: { id }, include: { payments: { select: { id: true } } } })
  if (!before) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  if (before.payments.length > 0) return NextResponse.json({ error: "Remove its payments before cancelling" }, { status: 400 })
  const invoice = await db.supplierInvoice.update({ where: { id }, data: { status: "CANCELLED" } })
  if (before.creditedInvoiceId) await refreshPaymentStatus(orgId, before.creditedInvoiceId)
  await logAudit({ orgId, userId: user.id, action: "cancel", entityType: "SupplierInvoice", entityId: id, before, after: invoice })
  return NextResponse.json(invoice)
})
