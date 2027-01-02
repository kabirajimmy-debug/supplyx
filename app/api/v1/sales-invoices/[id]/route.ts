import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { salesInvoiceSchema } from "@/lib/validations/sales"
import { salesInvoiceData, salesLinesData } from "@/lib/sales"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const invoice = await tenantDb(orgId).salesInvoice.findUnique({
    where: { id },
    include: {
      customer: true,
      salesOrder: { select: { id: true, orderNumber: true, shippingAddress: true } },
      lines: { include: { product: { select: { sku: true } } } },
      payments: { orderBy: { paidAt: "asc" } },
      creditNotes: { select: { id: true, invoiceNumber: true, total: true, status: true } },
      creditedInvoice: { select: { id: true, invoiceNumber: true } },
    },
  })
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  const db = tenantDb(orgId)
  const [convertedFrom, convertedTo] = await Promise.all([
    invoice.convertedFromId ? db.salesInvoice.findUnique({ where: { id: invoice.convertedFromId }, select: { id: true, invoiceNumber: true } }) : null,
    invoice.type === "PROFORMA"
      ? db.salesInvoice.findFirst({ where: { convertedFromId: id, status: { not: "VOID" } }, select: { id: true, invoiceNumber: true } })
      : null,
  ])
  return NextResponse.json({ ...invoice, convertedFrom, convertedTo })
})

/** Drafts only: an issued invoice is corrected with a credit note, never edited. */
export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const data = salesInvoiceSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.salesInvoice.findUnique({ where: { id }, include: { lines: true } })
  if (!before) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  if (before.status !== "DRAFT") {
    return NextResponse.json({ error: "An issued invoice can't be edited. Issue a credit note instead." }, { status: 400 })
  }
  const customer = await db.customer.findUnique({ where: { id: data.customerId }, select: { taxId: true } })
  const invoice = await db.salesInvoice.update({
    where: { id },
    data: {
      ...(await salesInvoiceData(orgId, org, { ...data, type: before.type as typeof data.type }, customer?.taxId ?? null)),
      lines: { deleteMany: {}, create: salesLinesData(data.lines) },
    },
  })
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "SalesInvoice", entityId: id, before, after: invoice })
  return NextResponse.json(invoice)
})
