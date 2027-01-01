import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { supplierInvoiceSchema } from "@/lib/validations/finance"
import { invoiceData, invoiceLinesData, matchInvoiceToPo } from "@/lib/supplier-invoices"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const invoice = await tenantDb(orgId).supplierInvoice.findUnique({
    where: { id },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          country: true,
          address: true,
          taxId: true,
          bankName: true,
          bankAccountName: true,
          bankAccountNumber: true,
          bankIban: true,
          bankSwiftCode: true,
          bankCountry: true,
        },
      },
      po: { select: { id: true, poNumber: true, currency: true } },
      lines: { include: { poLine: { select: { description: true, qty: true, unitPrice: true, receivedQty: true, productId: true } } } },
      payments: { orderBy: { paidAt: "asc" } },
      creditNotes: { select: { id: true, invoiceNumber: true, amount: true, status: true, invoiceDate: true } },
      creditedInvoice: { select: { id: true, invoiceNumber: true } },
    },
  })
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  return NextResponse.json(invoice)
})

/** Edit an invoice that hasn't been paid yet. */
export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const data = supplierInvoiceSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.supplierInvoice.findUnique({ where: { id }, include: { lines: true, payments: { select: { id: true } } } })
  if (!before) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  if (before.payments.length > 0 || !["PENDING", "MATCHED", "MISMATCHED"].includes(before.status)) {
    return NextResponse.json({ error: "An invoice with payments, or a cancelled invoice, can't be edited" }, { status: 400 })
  }
  const clash = await db.supplierInvoice.findFirst({ where: { invoiceNumber: data.invoiceNumber.trim(), id: { not: id } }, select: { id: true } })
  if (clash) return NextResponse.json({ error: `Invoice number ${data.invoiceNumber} is already recorded` }, { status: 409 })

  const invoice = await db.supplierInvoice.update({
    where: { id },
    data: {
      ...(await invoiceData(orgId, org.currency, data)),
      status: "PENDING",
      lines: { deleteMany: {}, create: invoiceLinesData(data.lines) },
    },
  })
  await matchInvoiceToPo(orgId, id)
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "SupplierInvoice", entityId: id, before, after: invoice })
  return NextResponse.json(invoice)
})
