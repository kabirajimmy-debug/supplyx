import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { nextSalesInvoiceNumber, salesInvoiceData, salesLinesData } from "@/lib/sales"
import { toDateInput } from "@/lib/commerce"

type Params = { params: Promise<{ id: string }> }

const schema = z.object({ type: z.enum(["INVOICE", "PROFORMA"]).default("INVOICE") })

/** Create a draft invoice (or proforma) copying the order's lines and terms. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const { type } = schema.parse(await request.json().catch(() => ({})))
  const db = tenantDb(orgId)
  const order = await db.salesOrder.findUnique({ where: { id }, include: { lines: true, customer: true } })
  if (!order) return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
  if (order.status === "CANCELLED") return NextResponse.json({ error: "The order is cancelled" }, { status: 400 })
  if (type === "INVOICE" && order.status === "DRAFT") {
    return NextResponse.json({ error: "Confirm the order before invoicing it (or create a proforma)" }, { status: 400 })
  }

  const input = {
    type,
    customerId: order.customerId,
    salesOrderId: order.id,
    currency: order.currency,
    exchangeRate: order.exchangeRate ? Number(order.exchangeRate) : undefined,
    paymentTerms: order.paymentTerms ?? undefined,
    incoterm: order.incoterm ?? undefined,
    incotermLocation: order.incotermLocation ?? undefined,
    customerReference: order.customerReference ?? undefined,
    shippingCost: order.shippingCost ? Number(order.shippingCost) : undefined,
    issueDate: toDateInput(new Date()),
    lines: order.lines.map((l) => ({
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
      invoiceNumber: await nextSalesInvoiceNumber(orgId, type),
      ...(await salesInvoiceData(orgId, org, { ...input, servedBy: user.name || undefined }, order.customer.taxId)),
      status: "DRAFT",
      lines: { create: salesLinesData(input.lines) },
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SalesInvoice", entityId: invoice.id, after: invoice })
  return NextResponse.json(invoice, { status: 201 })
})
