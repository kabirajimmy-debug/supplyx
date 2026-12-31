import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { supplierInvoiceSchema } from "@/lib/validations/finance"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const invoices = await db.supplierInvoice.findMany({
    orderBy: { createdAt: "desc" },
    include: { supplier: { select: { name: true } }, po: { select: { poNumber: true } } },
  })
  return NextResponse.json({ invoices })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = supplierInvoiceSchema.parse(body)

  const db = tenantDb(orgId)
  const invoice = await db.supplierInvoice.create({
    data: {
      orgId,
      supplierId: data.supplierId,
      poId: data.poId || null,
      invoiceNumber: data.invoiceNumber,
      amount: data.amount,
      currency: data.currency,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      status: "PENDING",
      lines: {
        create: data.lines.map((line) => ({ poLineId: line.poLineId || null, qty: line.qty, unitPrice: line.unitPrice })),
      },
    },
    include: { lines: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SupplierInvoice", entityId: invoice.id, after: invoice })

  return NextResponse.json(invoice, { status: 201 })
})
