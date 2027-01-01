import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { supplierInvoiceSchema } from "@/lib/validations/finance"
import { invoiceData, invoiceLinesData, matchInvoiceToPo, refreshPaymentStatus } from "@/lib/supplier-invoices"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const invoices = await db.supplierInvoice.findMany({
    orderBy: { createdAt: "desc" },
    include: { supplier: { select: { name: true, country: true } }, po: { select: { id: true, poNumber: true } } },
  })
  return NextResponse.json({ invoices })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  const data = supplierInvoiceSchema.parse(await request.json())
  const db = tenantDb(orgId)

  const duplicate = await db.supplierInvoice.findFirst({ where: { invoiceNumber: data.invoiceNumber.trim() }, select: { id: true } })
  if (duplicate) {
    return NextResponse.json({ error: `Invoice number ${data.invoiceNumber} is already recorded` }, { status: 409 })
  }
  if (data.type === "CREDIT_NOTE") {
    if (!data.creditedInvoiceId) return NextResponse.json({ error: "Choose the invoice this credit note applies to" }, { status: 400 })
    const original = await db.supplierInvoice.findUnique({ where: { id: data.creditedInvoiceId }, select: { supplierId: true } })
    if (!original || original.supplierId !== data.supplierId) {
      return NextResponse.json({ error: "The credited invoice must be from the same supplier" }, { status: 400 })
    }
  }

  const invoice = await db.supplierInvoice.create({
    data: {
      orgId,
      ...(await invoiceData(orgId, org.currency, data)),
      status: "PENDING",
      lines: { create: invoiceLinesData(data.lines) },
    },
    include: { lines: true },
  })

  await matchInvoiceToPo(orgId, invoice.id)
  if (invoice.creditedInvoiceId) await refreshPaymentStatus(orgId, invoice.creditedInvoiceId)
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SupplierInvoice", entityId: invoice.id, after: invoice })

  return NextResponse.json(invoice, { status: 201 })
})
