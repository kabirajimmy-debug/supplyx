import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { salesInvoiceSchema } from "@/lib/validations/sales"
import { nextSalesInvoiceNumber, salesInvoiceData, salesLinesData } from "@/lib/sales"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const salesInvoices = await tenantDb(orgId).salesInvoice.findMany({
    orderBy: { issueDate: "desc" },
    include: { customer: { select: { name: true, country: true } }, salesOrder: { select: { id: true, orderNumber: true } } },
  })
  return NextResponse.json({ salesInvoices })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  const data = salesInvoiceSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const customer = await db.customer.findUnique({ where: { id: data.customerId }, select: { taxId: true } })
  if (!customer) return NextResponse.json({ error: "Customer not found" }, { status: 404 })
  if (data.type === "CREDIT_NOTE") {
    const original = data.creditedInvoiceId
      ? await db.salesInvoice.findUnique({ where: { id: data.creditedInvoiceId }, select: { customerId: true, type: true } })
      : null
    if (!original || original.customerId !== data.customerId || original.type !== "INVOICE") {
      return NextResponse.json({ error: "Choose the customer's invoice this credit note applies to" }, { status: 400 })
    }
  }
  const invoice = await db.salesInvoice.create({
    data: {
      orgId,
      invoiceNumber: await nextSalesInvoiceNumber(orgId, data.type),
      ...(await salesInvoiceData(orgId, org, { ...data, servedBy: data.servedBy || user.name || undefined }, customer.taxId)),
      status: "DRAFT",
      lines: { create: salesLinesData(data.lines) },
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SalesInvoice", entityId: invoice.id, after: invoice })
  return NextResponse.json(invoice, { status: 201 })
})
