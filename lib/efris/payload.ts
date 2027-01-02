/**
 * Maps a SupplyX sales invoice to URA EFRIS interface T109 (invoice upload)
 * content. Field names follow URA's EFRIS system-to-system interface
 * specification; confirm them against the version URA gives you during
 * onboarding, because URA revises the spec. Pure function, no I/O.
 */

export interface EfrisInvoiceInput {
  invoiceNumber: string
  type: string
  issueDate: Date
  currency: string
  servedBy: string | null
  notes: string | null
  subtotal: number
  discountAmount: number
  taxAmount: number
  total: number
  lines: { description: string; qty: number; unitPrice: number; discountPercent: number | null; taxRatePercent: number | null; uom: string | null; sku: string | null; efrisCommodityCode: string | null }[]
  customer: { name: string; legalName: string | null; taxId: string | null; address: string | null; email: string | null; phone: string | null; country: string | null }
}
export interface EfrisSeller {
  tin: string
  legalName: string
  tradeName: string | null
  address: string | null
  phone: string | null
  email: string | null
  deviceNo: string
  branchId: string | null
  brn: string | null
}

const n2 = (x: number) => (Math.round(x * 100) / 100).toFixed(2)
const stamp = (d: Date) => {
  const p = (x: number) => String(x).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** EFRIS units of measure for the common SupplyX units; others are sent as-is. */
const UOM: Record<string, string> = { EA: "101", PCS: "101", KG: "103", L: "102", M: "104", BOX: "112", CTN: "113" }

/** Problems that would make URA reject the invoice, found before sending. */
export function validateForEfris(inv: EfrisInvoiceInput, seller: Partial<EfrisSeller>): string[] {
  const errors: string[] = []
  if (!seller.tin) errors.push("Your TIN is missing (Settings › Integrations › URA EFRIS)")
  if (!seller.deviceNo) errors.push("The EFRIS device number is missing (Settings › Integrations › URA EFRIS)")
  if (inv.type !== "INVOICE") errors.push("Only tax invoices are sent to EFRIS here; credit notes go through URA's credit-note application (T110), which isn't connected yet")
  inv.lines.forEach((l) => {
    if (!l.sku) errors.push(`"${l.description}" isn't a catalogue product; EFRIS only accepts goods registered with URA`)
    else if (!l.efrisCommodityCode) errors.push(`${l.sku} has no EFRIS commodity code (set it on the product)`)
  })
  return errors
}

export function buildT109(inv: EfrisInvoiceInput, seller: EfrisSeller) {
  const goods = inv.lines.map((l, i) => {
    // EFRIS unit prices include tax and total = qty × unitPrice. SupplyX prices
    // exclude tax and may carry a line discount, so the discount is folded into
    // the unit price and tax is added on top.
    const rate = l.taxRatePercent ?? 0
    const netUnit = l.unitPrice * (1 - (l.discountPercent ?? 0) / 100)
    const net = l.qty * netUnit
    const tax = (net * rate) / 100
    return {
      item: l.description,
      itemCode: l.sku ?? "",
      qty: String(l.qty),
      unitOfMeasure: UOM[(l.uom ?? "EA").toUpperCase()] ?? (l.uom ?? "101"),
      unitPrice: n2(netUnit * (1 + rate / 100)),
      total: n2(net + tax),
      taxRate: l.taxRatePercent == null ? "-" : (rate / 100).toFixed(2),
      tax: n2(tax),
      discountTotal: "",
      discountTaxRate: "",
      orderNumber: String(i),
      discountFlag: "2",
      deemedFlag: "2",
      exciseFlag: "2",
      goodsCategoryId: l.efrisCommodityCode ?? "",
      goodsCategoryName: "",
    }
  })
  const byRate = new Map<string, { net: number; tax: number }>()
  inv.lines.forEach((l) => {
    const net = l.qty * l.unitPrice * (1 - (l.discountPercent ?? 0) / 100)
    const key = l.taxRatePercent == null ? "-" : String(l.taxRatePercent)
    const x = byRate.get(key) ?? { net: 0, tax: 0 }
    x.net += net
    x.tax += (net * (l.taxRatePercent ?? 0)) / 100
    byRate.set(key, x)
  })
  const taxDetails = [...byRate.entries()].map(([rate, x]) => ({
    taxCategoryCode: rate === "-" ? "03" : Number(rate) === 0 ? "02" : "01", // 01 standard, 02 zero-rated, 03 exempt
    netAmount: n2(x.net),
    taxRate: rate === "-" ? "-" : (Number(rate) / 100).toFixed(2),
    taxAmount: n2(x.tax),
    grossAmount: n2(x.net + x.tax),
    taxRateName: rate === "-" ? "Exempt" : Number(rate) === 0 ? "Zero-rated" : "Standard",
  }))
  const buyerType = inv.customer.taxId ? "0" : inv.customer.country && inv.customer.country.toUpperCase() !== "UG" && inv.customer.country.toUpperCase() !== "UGANDA" ? "2" : "1" // 0 B2B, 1 B2C, 2 foreigner
  return {
    sellerDetails: {
      tin: seller.tin,
      ninBrn: seller.brn ?? "",
      legalName: seller.legalName,
      businessName: seller.tradeName ?? seller.legalName,
      address: seller.address ?? "",
      mobilePhone: seller.phone ?? "",
      linePhone: "",
      emailAddress: seller.email ?? "",
      placeOfBusiness: seller.address ?? "",
      referenceNo: inv.invoiceNumber,
      branchId: seller.branchId ?? "",
      isCheckReferenceNo: "1",
    },
    basicInformation: {
      invoiceNo: "",
      antifakeCode: "",
      deviceNo: seller.deviceNo,
      issuedDate: stamp(inv.issueDate),
      operator: inv.servedBy ?? "SupplyX",
      currency: inv.currency,
      oriInvoiceId: "",
      invoiceType: "1",
      invoiceKind: "1",
      dataSource: "103",
      invoiceIndustryCode: "101",
      isBatch: "0",
    },
    buyerDetails: {
      buyerTin: inv.customer.taxId ?? "",
      buyerNinBrn: "",
      buyerPassportNum: "",
      buyerLegalName: inv.customer.legalName ?? inv.customer.name,
      buyerBusinessName: inv.customer.name,
      buyerAddress: inv.customer.address ?? "",
      buyerEmail: inv.customer.email ?? "",
      buyerMobilePhone: inv.customer.phone ?? "",
      buyerLinePhone: "",
      buyerPlaceOfBusi: inv.customer.address ?? "",
      buyerType,
      buyerCitizenship: "",
      buyerSector: "",
      buyerReferenceNo: "",
    },
    goodsDetails: goods,
    taxDetails,
    summary: {
      netAmount: n2(inv.total - inv.taxAmount),
      taxAmount: n2(inv.taxAmount),
      grossAmount: n2(inv.total),
      itemCount: String(goods.length),
      modeCode: "1",
      remarks: inv.notes ?? "",
      qrCode: "",
    },
    payWay: [{ paymentMode: "102", paymentAmount: n2(inv.total), orderNumber: "a" }],
    extend: {},
  }
}

/** Fiscal fields from a successful T109 response's decoded content. */
export function parseT109Response(content: unknown) {
  const c = (content ?? {}) as { basicInformation?: Record<string, string>; summary?: Record<string, string> }
  const b = c.basicInformation ?? {}
  return {
    fiscalDocumentNumber: b.invoiceNo || null,
    fiscalVerificationCode: b.antifakeCode || null,
    fiscalDeviceNumber: b.deviceNo || null,
    fiscalIssuedAt: parseEfrisTime(b.issuedDate),
    fiscalQrCode: c.summary?.qrCode || null,
  }
}

/** EFRIS times come back as "dd/MM/yyyy HH:mm:ss" (the format requested) or "yyyy-MM-dd HH:mm:ss". */
export function parseEfrisTime(v?: string | null) {
  if (!v) return new Date()
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2}):(\d{2})/.exec(v)
  if (dmy) return new Date(`${dmy[3]}-${dmy[2]}-${dmy[1]}T${dmy[4]}:${dmy[5]}:${dmy[6]}+03:00`)
  const d = new Date(`${v.replace(" ", "T")}+03:00`)
  return Number.isNaN(d.getTime()) ? new Date() : d
}
