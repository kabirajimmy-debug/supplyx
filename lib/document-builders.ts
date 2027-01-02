import type { PdfDoc } from "@/lib/commercial-documents"
import { orgBankLines, orgParty } from "@/lib/commercial-documents"
import { documentTotals, formatDate, formatMoney, paymentTermsLabel } from "@/lib/commerce"
import type { CompanyProfile } from "@/hooks/use-organization"
import type { PurchaseOrderDetail } from "@/hooks/use-purchase-orders"
import type { ContractDetail } from "@/hooks/use-contracts"
import type { Customer, SalesInvoiceDetail, SalesLine, SalesOrderDetail } from "@/hooks/use-sales"
import type { DeliveryDetail } from "@/hooks/use-deliveries"

const n = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v))

export function incotermText(code: string | null | undefined, place: string | null | undefined) {
  if (!code) return null
  return place ? `${code} ${place} (Incoterms® 2020)` : `${code} (Incoterms® 2020)`
}

export function purchaseOrderPdfDoc(po: PurchaseOrderDetail, org: CompanyProfile): PdfDoc {
  const locale = org.documentLocale
  const lines = po.lines.map((l) => ({
    description: l.description,
    detail: [
      l.product?.sku ? `SKU ${l.product.sku}` : null,
      l.product?.hsCode ? `HS ${l.product.hsCode}` : null,
      l.requestedDate ? `Needed by ${formatDate(l.requestedDate, locale)}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    qty: Number(l.qty),
    uom: l.uom,
    unitPrice: Number(l.unitPrice),
    discountPercent: n(l.discountPercent),
    taxRatePercent: n(l.taxRatePercent),
  }))
  const primary = po.supplier.contacts[0]
  const w = po.deliveryWarehouse
  const shipTo = w
    ? { name: w.name, lines: [w.address, [w.city, w.country].filter(Boolean).join(", "), po.deliveryAddress] }
    : po.deliveryAddress
      ? { name: org.legalName || org.name, lines: [po.deliveryAddress] }
      : null

  return {
    title: "PURCHASE ORDER",
    number: po.revision > 0 ? `${po.poNumber} rev. ${po.revision}` : po.poNumber,
    subtitle: po.isBlanket ? "Blanket order" : null,
    watermark: ["DRAFT", "PENDING_APPROVAL"].includes(po.status) ? "DRAFT" : po.status === "CANCELLED" ? "CANCELLED" : null,
    locale,
    currency: po.currency,
    issuer: orgParty(org),
    counterpartyLabel: "Supplier",
    counterparty: {
      name: po.supplier.name,
      lines: [
        po.supplier.address,
        po.supplier.country,
        po.supplier.taxId ? `Tax ID: ${po.supplier.taxId}` : null,
        primary ? [primary.name, primary.email, primary.phone].filter(Boolean).join(" · ") : null,
      ],
    },
    extraParty: shipTo ? { label: "Ship to", party: shipTo } : null,
    meta: [
      { label: "Order date", value: formatDate(po.orderDate ?? po.createdAt, locale) },
      { label: "Delivery required", value: po.requestedDeliveryDate ? formatDate(po.requestedDeliveryDate, locale) : null },
      { label: "Incoterms", value: incotermText(po.incoterms, po.incotermLocation) },
      { label: "Payment terms", value: paymentTermsLabel(po.paymentTerms) },
      { label: "Currency", value: po.currency },
      { label: "Your reference", value: po.supplierReference },
      { label: "Contract", value: po.contract ? po.contract.contractNumber ?? po.contract.title : null },
      { label: "Buyer contact", value: [po.buyerContactName, po.buyerContactEmail].filter(Boolean).join(" · ") || null },
    ],
    lines,
    totals: documentTotals(lines, { shipping: po.shippingCost }),
    sections: [
      { title: "Notes", body: po.notes },
      { title: "Terms and conditions", body: po.termsAndConditions },
      {
        title: "Acknowledgement",
        body: "Please confirm acceptance of this order, the delivery date and the prices by returning a signed copy or an order acknowledgement quoting the PO number.",
      },
    ],
    signatures: [
      { label: "Authorised by (buyer)", name: po.buyerContactName },
      { label: "Accepted by (supplier)" },
    ],
    footer: org.documentFooter,
    logo: org.documentLogo,
  }
}

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  framework: "Framework agreement",
  purchase: "Purchase contract",
  service: "Service contract",
}

export function contractPdfDoc(c: ContractDetail, org: CompanyProfile): PdfDoc {
  const locale = org.documentLocale
  const money = (v: string | number | null) => (v === null ? null : formatMoney(v, c.currency ?? "USD", locale))
  const renewal = c.autoRenew
    ? `Renews automatically for ${c.renewalTermMonths ?? 12} months unless either party gives ${c.noticePeriodDays ?? 30} days' written notice before the end date.`
    : c.noticePeriodDays
      ? `Either party may terminate with ${c.noticePeriodDays} days' written notice.`
      : null
  const priceList = c.items.length
    ? c.items
        .map((i) => {
          const range = [i.minQty ? `min ${Number(i.minQty)}` : null, i.maxQty ? `max ${Number(i.maxQty)}` : null].filter(Boolean).join(", ")
          return `• ${i.product?.sku ? `${i.product.sku} ` : ""}${i.description}: ${money(i.unitPrice)} per ${i.uom ?? "unit"}${range ? ` (${range})` : ""}${i.leadTimeDays ? `, lead time ${i.leadTimeDays} days` : ""}`
        })
        .join("\n")
    : null

  return {
    title: "CONTRACT",
    number: c.version > 1 ? `${c.contractNumber ?? c.title} v${c.version}` : (c.contractNumber ?? c.title),
    subtitle: `${CONTRACT_TYPE_LABELS[c.type] ?? c.type} · ${c.title}`,
    watermark: c.status === "DRAFT" ? "DRAFT" : c.status === "TERMINATED" ? "TERMINATED" : null,
    locale,
    currency: c.currency ?? "USD",
    issuer: orgParty(org),
    counterpartyLabel: "Between (buyer)",
    counterparty: orgParty(org),
    extraParty: {
      label: "And (supplier)",
      party: {
        name: c.supplier.name,
        lines: [c.supplier.address, c.supplier.country, c.supplier.taxId ? `Tax ID: ${c.supplier.taxId}` : null],
      },
    },
    meta: [
      { label: "Effective from", value: formatDate(c.startDate, locale) },
      { label: "Until", value: formatDate(c.endDate, locale) },
      { label: "Contract value", value: money(c.value) },
      { label: "Payment terms", value: paymentTermsLabel(c.paymentTerms) },
      { label: "Incoterms", value: incotermText(c.incoterm, c.incotermLocation) },
      { label: "Liability cap", value: money(c.liabilityCap) },
      { label: "Governing law", value: c.governingLaw },
      { label: "Contract owner", value: c.ownerName },
    ],
    sections: [
      { title: "1. Scope and terms", body: c.terms },
      { title: "2. Agreed prices", body: priceList },
      { title: "3. Price adjustment", body: c.priceAdjustment },
      { title: "4. Service levels", body: c.serviceLevels },
      { title: "5. Penalties and liquidated damages", body: c.penaltyClause },
      { title: "6. Term, renewal and termination", body: renewal },
      {
        title: "7. Governing law and disputes",
        body: [c.governingLaw && `This contract is governed by ${c.governingLaw}.`, c.jurisdiction && `Jurisdiction: ${c.jurisdiction}.`, c.disputeResolution && `Disputes: ${c.disputeResolution}.`]
          .filter(Boolean)
          .join(" ") || null,
      },
    ],
    signatures: [
      { label: `For ${org.legalName || org.name}`, name: c.buyerSignatoryName, title: c.buyerSignatoryTitle },
      { label: `For ${c.supplier.name}`, name: c.supplierSignatoryName, title: c.supplierSignatoryTitle },
    ],
    footer: org.documentFooter,
    logo: org.documentLogo,
  }
}

function customerParty(c: Customer) {
  const cityLine = [c.postalCode, c.city].filter(Boolean).join(" ")
  return {
    name: c.legalName || c.name,
    lines: [
      c.address,
      [cityLine, c.country].filter(Boolean).join(", ") || null,
      c.taxId ? `Tax / VAT ID: ${c.taxId}` : null,
      [c.contactName, c.email, c.phone].filter(Boolean).join(" · ") || null,
    ],
  }
}

function salesPdfLines(lines: SalesLine[]) {
  return lines.map((l) => ({
    description: l.description,
    detail: [l.product?.sku ? `SKU ${l.product.sku}` : null, l.hsCode ? `HS ${l.hsCode}` : null, l.countryOfOrigin ? `Origin ${l.countryOfOrigin}` : null]
      .filter(Boolean)
      .join(" · "),
    qty: Number(l.qty),
    uom: l.uom,
    unitPrice: Number(l.unitPrice),
    discountPercent: n(l.discountPercent),
    taxRatePercent: n(l.taxRatePercent),
  }))
}

export function salesOrderPdfDoc(o: SalesOrderDetail, org: CompanyProfile): PdfDoc {
  const locale = org.documentLocale
  const lines = salesPdfLines(o.lines)
  const shipTo = o.shippingAddress || o.customer.shippingAddress
  return {
    title: "ORDER CONFIRMATION",
    number: o.orderNumber,
    watermark: o.status === "DRAFT" ? "DRAFT" : o.status === "CANCELLED" ? "CANCELLED" : null,
    locale,
    currency: o.currency,
    issuer: orgParty(org),
    counterpartyLabel: "Customer",
    counterparty: customerParty(o.customer),
    extraParty: shipTo ? { label: "Deliver to", party: { name: o.customer.name, lines: [shipTo] } } : null,
    meta: [
      { label: "Order date", value: formatDate(o.orderDate, locale) },
      { label: "Your order ref.", value: o.customerReference },
      { label: "Delivery by", value: o.requestedDeliveryDate ? formatDate(o.requestedDeliveryDate, locale) : null },
      { label: "Incoterms", value: incotermText(o.incoterm, o.incotermLocation) },
      { label: "Payment terms", value: paymentTermsLabel(o.paymentTerms) },
      { label: "Currency", value: o.currency },
      { label: "Ships from", value: o.shipFromWarehouse ? [o.shipFromWarehouse.city, o.shipFromWarehouse.country].filter(Boolean).join(", ") || o.shipFromWarehouse.name : null },
    ],
    lines,
    totals: documentTotals(lines, { shipping: o.shippingCost }),
    sections: [{ title: "Notes", body: o.notes }],
    footer: org.documentFooter,
    logo: org.documentLogo,
  }
}

const INVOICE_TITLES: Record<string, string> = { INVOICE: "TAX INVOICE", PROFORMA: "PROFORMA INVOICE", CREDIT_NOTE: "CREDIT NOTE" }

export function salesInvoicePdfDoc(inv: SalesInvoiceDetail, org: CompanyProfile): PdfDoc {
  const locale = org.documentLocale
  const lines = salesPdfLines(inv.lines)
  const shipTo = inv.salesOrder?.shippingAddress || inv.customer.shippingAddress
  const rate = inv.exchangeRate ? Number(inv.exchangeRate) : null
  return {
    title: INVOICE_TITLES[inv.type] ?? "INVOICE",
    number: inv.invoiceNumber,
    subtitle: inv.creditedInvoice ? `Credits invoice ${inv.creditedInvoice.invoiceNumber}` : inv.type === "PROFORMA" ? "Not a demand for payment" : null,
    watermark: inv.status === "DRAFT" ? "DRAFT" : inv.status === "VOID" ? "VOID" : inv.status === "PAID" ? "PAID" : null,
    locale,
    currency: inv.currency,
    issuer: orgParty({ ...org, taxId: inv.sellerTaxId ?? org.taxId }),
    counterpartyLabel: "Bill to",
    counterparty: customerParty({ ...inv.customer, taxId: inv.buyerTaxId ?? inv.customer.taxId }),
    extraParty: shipTo ? { label: "Ship to", party: { name: inv.customer.name, lines: [shipTo] } } : null,
    meta: [
      { label: "Invoice date", value: formatDate(inv.issueDate, locale) },
      { label: "Date of supply", value: inv.supplyDate ? formatDate(inv.supplyDate, locale) : null },
      { label: "Due date", value: inv.dueDate ? formatDate(inv.dueDate, locale) : null },
      { label: "Payment terms", value: paymentTermsLabel(inv.paymentTerms) },
      { label: "Your reference", value: inv.customerReference },
      { label: "Our order", value: inv.salesOrder?.orderNumber },
      { label: "Incoterms", value: incotermText(inv.incoterm, inv.incotermLocation) },
      { label: "Currency", value: rate && rate !== 1 ? `${inv.currency} (1 = ${rate.toPrecision(6)} ${org.currency})` : inv.currency },
    ],
    lines,
    totals: documentTotals(lines, { shipping: inv.shippingAmount }),
    amountPaid: inv.type === "INVOICE" ? Number(inv.amountPaid) : undefined,
    bank: inv.type === "CREDIT_NOTE" ? undefined : orgBankLines(org),
    sections: [
      { title: "Notes", body: inv.notes },
      {
        title: "Payment",
        body: inv.type === "INVOICE" ? `Please quote ${inv.invoiceNumber} as the payment reference. Bank charges are for the payer's account.` : null,
      },
    ],
    footer: org.documentFooter,
    logo: org.documentLogo,
  }
}

export function deliveryNotePdfDoc(d: DeliveryDetail, org: CompanyProfile): PdfDoc {
  const locale = org.documentLocale
  const c = d.customer
  return {
    title: "DELIVERY NOTE",
    number: d.deliveryNumber,
    subtitle: `Order ${d.salesOrder.orderNumber}`,
    watermark: d.status === "CANCELLED" ? "CANCELLED" : null,
    locale,
    currency: org.currency,
    issuer: orgParty(org),
    counterpartyLabel: "Deliver to",
    counterparty: {
      name: c.legalName || c.name,
      lines: [d.deliveryAddress || c.address, [c.city, c.country].filter(Boolean).join(", ") || null, c.contactName && `Attn: ${c.contactName}${c.phone ? ` · ${c.phone}` : ""}`],
    },
    extraParty: { label: "Dispatched from", party: { name: d.warehouse.name, lines: [d.warehouse.address, [d.warehouse.city, d.warehouse.country].filter(Boolean).join(", ") || null] } },
    meta: [
      { label: "Dispatch date", value: formatDate(d.dispatchedAt, locale) },
      { label: "Sales order", value: d.salesOrder.orderNumber },
      { label: "Customer PO", value: d.salesOrder.customerReference },
      { label: "Carrier", value: d.carrierName },
      { label: "Vehicle", value: d.vehicleNumber },
      { label: "Driver", value: [d.driverName, d.driverPhone].filter(Boolean).join(" · ") || null },
      { label: "Tracking no.", value: d.trackingNumber },
    ],
    quantityOnly: true,
    lines: d.lines.map((l) => ({
      description: l.description,
      detail: [l.product?.sku && `SKU ${l.product.sku}`, l.lotNumber && `Lot ${l.lotNumber}`, l.expiryDate && `Expires ${formatDate(l.expiryDate, locale)}`].filter(Boolean).join(" · ") || null,
      qty: Number(l.qty),
      uom: l.uom,
      unitPrice: 0,
    })),
    sections: [
      { title: "Notes", body: d.notes },
      {
        title: "Received in good order",
        body: d.podReceivedBy
          ? `Received by ${d.podReceivedBy}${d.podReceivedAt ? ` on ${formatDate(d.podReceivedAt, locale)}` : ""}.`
          : "Name: ______________________    Signature: ______________________    Date: ____________",
      },
    ],
    footer: org.documentFooter,
    logo: org.documentLogo,
  }
}
