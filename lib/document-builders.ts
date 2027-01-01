import type { PdfDoc } from "@/lib/commercial-documents"
import { orgBankLines, orgParty } from "@/lib/commercial-documents"
import { documentTotals, formatDate, paymentTermsLabel } from "@/lib/commerce"
import type { CompanyProfile } from "@/hooks/use-organization"
import type { PurchaseOrderDetail } from "@/hooks/use-purchase-orders"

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
  }
}
