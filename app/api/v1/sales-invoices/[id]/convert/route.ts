import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { nextSalesInvoiceNumber, salesInvoiceData, salesLinesData } from "@/lib/sales"
import { toDateInput } from "@/lib/commerce"

type Params = { params: Promise<{ id: string }> }

/** Create a draft tax invoice from a proforma: same customer, terms and lines, a new INV- number. */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const proforma = await db.salesInvoice.findUnique({ where: { id }, include: { lines: true, customer: { select: { taxId: true } } } })
  if (!proforma) return NextResponse.json({ error: "Proforma not found" }, { status: 404 })
  if (proforma.type !== "PROFORMA") return NextResponse.json({ error: "Only a proforma can be converted to a tax invoice" }, { status: 400 })
  if (proforma.status === "VOID") return NextResponse.json({ error: "This proforma is void" }, { status: 400 })

  const existing = await db.salesInvoice.findFirst({ where: { convertedFromId: id, status: { not: "VOID" } }, select: { id: true, invoiceNumber: true } })
  if (existing) {
    return NextResponse.json({ error: `Already converted to tax invoice ${existing.invoiceNumber}`, id: existing.id }, { status: 409 })
  }

  const input = {
    type: "INVOICE" as const,
    customerId: proforma.customerId,
    salesOrderId: proforma.salesOrderId ?? undefined,
    currency: proforma.currency,
    exchangeRate: proforma.exchangeRate ? Number(proforma.exchangeRate) : undefined,
    paymentTerms: proforma.paymentTerms ?? undefined,
    incoterm: proforma.incoterm ?? undefined,
    incotermLocation: proforma.incotermLocation ?? undefined,
    customerReference: proforma.customerReference ?? undefined,
    shippingCost: Number(proforma.shippingAmount) || undefined,
    supplyDate: toDateInput(proforma.supplyDate) || undefined,
    issueDate: toDateInput(new Date()),
    notes: proforma.notes ?? undefined,
    servedBy: proforma.servedBy || user.name || undefined,
    lines: proforma.lines.map((l) => ({
      productId: l.productId ?? undefined,
      description: l.description,
      qty: Number(l.qty),
      unitPrice: Number(l.unitPrice),
      uom: l.uom ?? undefined,
      discountPercent: l.discountPercent !== null ? Number(l.discountPercent) : undefined,
      taxRatePercent: l.taxRatePercent !== null ? Number(l.taxRatePercent) : undefined,
      hsCode: l.hsCode ?? undefined,
      countryOfOrigin: l.countryOfOrigin ?? undefined,
    })),
  }

  const invoice = await db.salesInvoice.create({
    data: {
      orgId,
      invoiceNumber: await nextSalesInvoiceNumber(orgId, "INVOICE"),
      ...(await salesInvoiceData(orgId, org, input, proforma.customer.taxId)),
      convertedFromId: id,
      status: "DRAFT",
      lines: { create: salesLinesData(input.lines) },
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SalesInvoice", entityId: invoice.id, after: invoice })
  return NextResponse.json(invoice, { status: 201 })
})
