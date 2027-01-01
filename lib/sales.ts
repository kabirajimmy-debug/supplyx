import { tenantDb } from "@/lib/tenant-db"
import { getRate } from "@/lib/exchange-rates"
import { geocodeLocation } from "@/lib/geocoding"
import { documentTotals, dueDateFromTerms, optionalDate, round2 } from "@/lib/commerce"
import type { CustomerInput, SalesInvoiceInput, SalesOrderInput } from "@/lib/validations/sales"

export async function nextSalesOrderNumber(orgId: string) {
  const count = await tenantDb(orgId).salesOrder.count()
  return `SO-${String(count + 1).padStart(5, "0")}`
}

/** Sequential per type and year: INV-2027-00001, PF-2027-00001, CN-2027-00001. */
export async function nextSalesInvoiceNumber(orgId: string, type: SalesInvoiceInput["type"]) {
  const prefix = `${type === "CREDIT_NOTE" ? "CN" : type === "PROFORMA" ? "PF" : "INV"}-${new Date().getUTCFullYear()}-`
  const count = await tenantDb(orgId).salesInvoice.count({ where: { invoiceNumber: { startsWith: prefix } } })
  return `${prefix}${String(count + 1).padStart(5, "0")}`
}

export async function customerData(data: CustomerInput) {
  const base = {
    name: data.name.trim(),
    legalName: data.legalName || null,
    code: data.code || null,
    country: data.country.trim(),
    city: data.city || null,
    address: data.address || null,
    postalCode: data.postalCode || null,
    shippingAddress: data.shippingAddress || null,
    taxId: data.taxId || null,
    email: data.email || null,
    phone: data.phone || null,
    website: data.website || null,
    contactName: data.contactName || null,
    currency: data.currency || null,
    paymentTerms: data.paymentTerms || null,
    incoterm: data.incoterm || null,
    creditLimit: data.creditLimit ?? null,
    status: data.status ?? "ACTIVE",
    notes: data.notes || null,
  }
  // Place the customer on the network map. Never blocks saving if the geocoder is unavailable.
  const geo = await geocodeLocation({ address: base.address, city: base.city, country: base.country }).catch(() => null)
  return { ...base, latitude: geo?.latitude ?? null, longitude: geo?.longitude ?? null }
}

export function salesLinesData(lines: SalesOrderInput["lines"]) {
  return lines.map((l) => ({
    productId: l.productId || null,
    description: l.description,
    qty: l.qty,
    unitPrice: l.unitPrice,
    uom: l.uom || null,
    discountPercent: l.discountPercent ?? null,
    taxRatePercent: l.taxRatePercent ?? null,
    hsCode: l.hsCode || null,
    countryOfOrigin: l.countryOfOrigin || null,
  }))
}

export async function salesOrderData(orgId: string, baseCurrency: string, data: SalesOrderInput) {
  const orderDate = optionalDate(data.orderDate) ?? new Date()
  return {
    customerId: data.customerId,
    customerReference: data.customerReference || null,
    orderDate,
    requestedDeliveryDate: optionalDate(data.requestedDeliveryDate),
    currency: data.currency,
    exchangeRate: data.exchangeRate ?? (await getRate(orgId, data.currency, baseCurrency, orderDate)),
    incoterm: data.incoterm || null,
    incotermLocation: data.incotermLocation || null,
    paymentTerms: data.paymentTerms || null,
    shipFromWarehouseId: data.shipFromWarehouseId || null,
    shippingAddress: data.shippingAddress || null,
    shippingCost: data.shippingCost ?? null,
    notes: data.notes || null,
  }
}

export async function salesInvoiceData(
  orgId: string,
  org: { currency: string; taxId: string | null },
  data: SalesInvoiceInput,
  buyerTaxId: string | null
) {
  const issueDate = optionalDate(data.issueDate) ?? new Date()
  const totals = documentTotals(data.lines, { shipping: data.shippingCost })
  return {
    type: data.type,
    customerId: data.customerId,
    salesOrderId: data.salesOrderId || null,
    creditedInvoiceId: data.type === "CREDIT_NOTE" ? data.creditedInvoiceId || null : null,
    issueDate,
    supplyDate: optionalDate(data.supplyDate),
    dueDate: optionalDate(data.dueDate) ?? dueDateFromTerms(issueDate, data.paymentTerms),
    currency: data.currency,
    exchangeRate: data.exchangeRate ?? (await getRate(orgId, data.currency, org.currency, issueDate)),
    paymentTerms: data.paymentTerms || null,
    incoterm: data.incoterm || null,
    incotermLocation: data.incotermLocation || null,
    customerReference: data.customerReference || null,
    subtotal: totals.subtotal,
    discountAmount: totals.discount,
    taxAmount: totals.tax,
    shippingAmount: totals.shipping,
    total: totals.total,
    sellerTaxId: org.taxId,
    buyerTaxId,
    notes: data.notes || null,
    ...(data.servedBy !== undefined ? { servedBy: data.servedBy || null } : {}),
  }
}

/** Outstanding receivable for a customer in their invoices' currencies, converted at each invoice's rate into base. */
export async function customerOutstandingBase(orgId: string, customerId: string) {
  const invoices = await tenantDb(orgId).salesInvoice.findMany({
    where: { customerId, type: "INVOICE", status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
    select: { total: true, amountPaid: true, exchangeRate: true },
  })
  return round2(invoices.reduce((s, i) => s + (Number(i.total) - Number(i.amountPaid)) * Number(i.exchangeRate ?? 1), 0))
}

/** Recompute amountPaid / status for a sales invoice from its payments and credit notes. */
export async function refreshSalesInvoiceStatus(orgId: string, invoiceId: string) {
  const db = tenantDb(orgId)
  const inv = await db.salesInvoice.findUnique({ where: { id: invoiceId }, include: { payments: true, creditNotes: true } })
  if (!inv || inv.type !== "INVOICE" || inv.status === "DRAFT" || inv.status === "VOID") return inv
  const paid = round2(inv.payments.reduce((s, p) => s + Number(p.amount), 0))
  const credited = round2(inv.creditNotes.filter((c) => c.status !== "VOID" && c.status !== "DRAFT").reduce((s, c) => s + Number(c.total), 0))
  const due = round2(Number(inv.total) - credited)
  const status = paid >= due - 0.005 ? "PAID" : paid > 0 ? "PARTIALLY_PAID" : "ISSUED"
  return db.salesInvoice.update({ where: { id: invoiceId }, data: { amountPaid: paid, status } })
}
