/**
 * Shared reference data and money math for international commercial
 * documents: purchase orders, supplier invoices, contracts, sales orders and
 * sales invoices. Safe to import from both server and client code.
 */

export const INCOTERMS_2020 = [
  { code: "EXW", label: "EXW — Ex Works" },
  { code: "FCA", label: "FCA — Free Carrier" },
  { code: "FAS", label: "FAS — Free Alongside Ship" },
  { code: "FOB", label: "FOB — Free On Board" },
  { code: "CFR", label: "CFR — Cost and Freight" },
  { code: "CIF", label: "CIF — Cost, Insurance and Freight" },
  { code: "CPT", label: "CPT — Carriage Paid To" },
  { code: "CIP", label: "CIP — Carriage and Insurance Paid To" },
  { code: "DAP", label: "DAP — Delivered At Place" },
  { code: "DPU", label: "DPU — Delivered at Place Unloaded" },
  { code: "DDP", label: "DDP — Delivered Duty Paid" },
] as const

/** `days` is the credit period used to compute a due date; null means it depends on an event (shipment, documents). */
export const PAYMENT_TERMS = [
  { code: "CIA", label: "Cash in advance", days: 0 },
  { code: "ADV_30_70", label: "30% advance, 70% before shipment", days: 0 },
  { code: "ADV_50_50", label: "50% advance, 50% on delivery", days: 0 },
  { code: "COD", label: "Cash on delivery", days: 0 },
  { code: "DUE_ON_RECEIPT", label: "Due on receipt", days: 0 },
  { code: "NET_7", label: "Net 7 days", days: 7 },
  { code: "NET_15", label: "Net 15 days", days: 15 },
  { code: "NET_30", label: "Net 30 days", days: 30 },
  { code: "NET_45", label: "Net 45 days", days: 45 },
  { code: "NET_60", label: "Net 60 days", days: 60 },
  { code: "NET_90", label: "Net 90 days", days: 90 },
  { code: "EOM_30", label: "30 days end of month", days: 30 },
  { code: "LC_SIGHT", label: "Letter of credit at sight", days: null },
  { code: "LC_60", label: "Letter of credit, 60 days usance", days: null },
  { code: "LC_90", label: "Letter of credit, 90 days usance", days: null },
  { code: "CAD", label: "Cash against documents (D/P)", days: null },
  { code: "DA_60", label: "Documents against acceptance, 60 days", days: null },
] as const

export const PAYMENT_METHODS = [
  { code: "BANK_TRANSFER", label: "Bank transfer" },
  { code: "SWIFT", label: "SWIFT wire" },
  { code: "SEPA", label: "SEPA transfer" },
  { code: "LETTER_OF_CREDIT", label: "Letter of credit" },
  { code: "DOCUMENTARY_COLLECTION", label: "Documentary collection" },
  { code: "MOBILE_MONEY", label: "Mobile money" },
  { code: "CARD", label: "Card" },
  { code: "CHEQUE", label: "Cheque" },
  { code: "CASH", label: "Cash" },
  { code: "OFFSET", label: "Offset / credit note" },
] as const

export const TAX_TYPES = ["VAT", "GST", "SALES_TAX", "EXCISE", "WITHHOLDING"] as const

export const CURRENCIES = [
  "USD", "EUR", "GBP", "CNY", "JPY", "INR", "AED", "SAR", "CHF", "CAD", "AUD", "SGD", "HKD", "KRW", "TRY", "ZAR",
  "NGN", "KES", "UGX", "TZS", "RWF", "ETB", "GHS", "EGP", "MAD", "XOF", "XAF", "BRL", "MXN",
] as const

export const UNITS_OF_MEASURE = ["EA", "PCS", "SET", "BOX", "CTN", "PAL", "KG", "G", "MT", "L", "ML", "M", "M2", "M3", "HR", "DAY"] as const

export const GOVERNING_LAW_SUGGESTIONS = [
  "Laws of England and Wales",
  "Laws of the State of New York",
  "Laws of Singapore",
  "Swiss law",
  "UN Convention on Contracts for the International Sale of Goods (CISG)",
  "Laws of Uganda",
  "Laws of Kenya",
] as const

export const DISPUTE_RESOLUTION_SUGGESTIONS = [
  "ICC arbitration (International Chamber of Commerce)",
  "LCIA arbitration (London)",
  "SIAC arbitration (Singapore)",
  "UNCITRAL arbitration rules",
  "Courts of the governing law jurisdiction",
  "Mediation, then arbitration",
] as const

export function paymentTermsLabel(code: string | null | undefined) {
  if (!code) return null
  return PAYMENT_TERMS.find((t) => t.code === code)?.label ?? code
}

export function paymentMethodLabel(code: string | null | undefined) {
  if (!code) return null
  return PAYMENT_METHODS.find((t) => t.code === code)?.label ?? code
}

/** Due date implied by payment terms, or null when the terms don't define a fixed credit period. */
export function dueDateFromTerms(from: Date, code: string | null | undefined): Date | null {
  const term = PAYMENT_TERMS.find((t) => t.code === code)
  if (!term || term.days === null) return null
  const due = new Date(from)
  if (term.code === "EOM_30") {
    due.setMonth(due.getMonth() + 1, 0) // end of this month
  }
  due.setDate(due.getDate() + term.days)
  return due
}

export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function num(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

export interface AmountLine {
  qty: unknown
  unitPrice: unknown
  discountPercent?: unknown
  taxRatePercent?: unknown
}

export function lineAmounts(line: AmountLine) {
  const gross = num(line.qty) * num(line.unitPrice)
  const discount = gross * (num(line.discountPercent) / 100)
  const net = gross - discount
  const tax = net * (num(line.taxRatePercent) / 100)
  return { gross: round2(gross), discount: round2(discount), net: round2(net), tax: round2(tax), total: round2(net + tax) }
}

export interface DocumentTotals {
  subtotal: number // sum of qty × price before discounts
  discount: number
  net: number // subtotal - discount
  tax: number
  shipping: number
  total: number // net + tax + shipping
  withholding: number
  payable: number // total - withholding
  taxBreakdown: { ratePercent: number; taxable: number; tax: number }[]
}

export function documentTotals(lines: AmountLine[], opts: { shipping?: unknown; withholdingPercent?: unknown } = {}): DocumentTotals {
  let subtotal = 0
  let discount = 0
  let tax = 0
  const byRate = new Map<number, { taxable: number; tax: number }>()
  for (const l of lines) {
    const a = lineAmounts(l)
    subtotal += a.gross
    discount += a.discount
    tax += a.tax
    const rate = num(l.taxRatePercent)
    const entry = byRate.get(rate) ?? { taxable: 0, tax: 0 }
    entry.taxable += a.net
    entry.tax += a.tax
    byRate.set(rate, entry)
  }
  const net = subtotal - discount
  const shipping = num(opts.shipping)
  const total = net + tax + shipping
  // Withholding tax is deducted from the net (pre-tax) amount, the common basis internationally.
  const withholding = net * (num(opts.withholdingPercent) / 100)
  return {
    subtotal: round2(subtotal),
    discount: round2(discount),
    net: round2(net),
    tax: round2(tax),
    shipping: round2(shipping),
    total: round2(total),
    withholding: round2(withholding),
    payable: round2(total - withholding),
    taxBreakdown: [...byRate.entries()]
      .filter(([rate]) => rate > 0)
      .sort(([a], [b]) => a - b)
      .map(([ratePercent, v]) => ({ ratePercent, taxable: round2(v.taxable), tax: round2(v.tax) })),
  }
}

export function formatMoney(amount: unknown, currency: string | null | undefined, locale?: string | null) {
  const n = num(amount)
  const code = currency || "USD"
  try {
    return new Intl.NumberFormat(locale || "en-US", { style: "currency", currency: code, currencyDisplay: "code" }).format(n)
  } catch {
    return `${code} ${n.toFixed(2)}`
  }
}

export function formatDate(value: string | Date | null | undefined, locale?: string | null) {
  if (!value) return "—"
  const d = typeof value === "string" ? new Date(value) : value
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat(locale || "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(d)
}

/** "2026-05-01" → Date, "" / undefined → null. Used for optional date inputs. */
export function optionalDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Date → "YYYY-MM-DD" for <input type="date">. */
export function toDateInput(value: string | Date | null | undefined) {
  if (!value) return ""
  const d = typeof value === "string" ? new Date(value) : value
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10)
}
