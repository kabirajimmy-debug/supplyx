import { tenantDb } from "@/lib/tenant-db"
import { getRate } from "@/lib/exchange-rates"
import { documentTotals, dueDateFromTerms, optionalDate, round2 } from "@/lib/commerce"
import type { SupplierInvoiceInput } from "@/lib/validations/finance"

/** Price difference allowed before an invoice line counts as a mismatch. */
export const PRICE_TOLERANCE_PERCENT = 2
/** Quantity difference allowed (percent of ordered qty). */
export const QTY_TOLERANCE_PERCENT = 0

/** Header amounts and dates computed from the lines and terms. */
export async function invoiceData(orgId: string, baseCurrency: string, data: SupplierInvoiceInput) {
  const hasLines = data.lines.length > 0
  const totals = hasLines
    ? documentTotals(data.lines, { shipping: data.shippingCost, withholdingPercent: data.withholdingTaxPercent })
    : null
  const invoiceDate = optionalDate(data.invoiceDate)
  const dueDate = optionalDate(data.dueDate) ?? (invoiceDate ? dueDateFromTerms(invoiceDate, data.paymentTerms) : null)
  const amount = totals ? totals.total : round2(data.amount)
  const withholding = totals
    ? totals.withholding
    : round2(amount * ((data.withholdingTaxPercent ?? 0) / 100))

  return {
    supplierId: data.supplierId,
    poId: data.poId || null,
    invoiceNumber: data.invoiceNumber.trim(),
    type: data.type ?? "INVOICE",
    creditedInvoiceId: data.type === "CREDIT_NOTE" ? data.creditedInvoiceId || null : null,
    amount,
    currency: data.currency,
    dueDate,
    invoiceDate,
    receivedDate: optionalDate(data.receivedDate),
    supplyDate: optionalDate(data.supplyDate),
    paymentTerms: data.paymentTerms || null,
    supplierTaxId: data.supplierTaxId || null,
    buyerTaxId: data.buyerTaxId || null,
    subtotal: totals?.subtotal ?? null,
    discountAmount: totals?.discount ?? null,
    taxAmount: totals?.tax ?? null,
    shippingAmount: data.shippingCost ?? null,
    withholdingTaxPercent: data.withholdingTaxPercent ?? null,
    withholdingTaxAmount: withholding || null,
    exchangeRate: data.exchangeRate ?? (await getRate(orgId, data.currency, baseCurrency, invoiceDate ?? new Date())),
    fileUrl: data.fileUrl || null,
    fileName: data.fileName || null,
    notes: data.notes || null,
    fiscalDocumentNumber: data.fiscalDocumentNumber?.trim() || null,
    fiscalVerificationCode: data.fiscalVerificationCode?.trim() || null,
    fiscalDeviceNumber: data.fiscalDeviceNumber?.trim() || null,
  }
}

export function invoiceLinesData(lines: SupplierInvoiceInput["lines"]) {
  return lines.map((l) => ({
    poLineId: l.poLineId || null,
    description: l.description || null,
    qty: l.qty,
    unitPrice: l.unitPrice,
    uom: l.uom || null,
    discountPercent: l.discountPercent ?? null,
    taxRatePercent: l.taxRatePercent ?? null,
  }))
}

/** Amount the buyer actually owes: total less withholding tax. */
export function payableAmount(inv: { amount: unknown; withholdingTaxAmount: unknown }) {
  return round2(Number(inv.amount) - Number(inv.withholdingTaxAmount ?? 0))
}

/**
 * Check an invoice's lines against its PO (ordered qty, received qty, price)
 * within the tolerances above, and set MATCHED / MISMATCHED. Invoices
 * without a PO, credit notes, and invoices already paid are left alone.
 */
export async function matchInvoiceToPo(orgId: string, invoiceId: string) {
  const db = tenantDb(orgId)
  const invoice = await db.supplierInvoice.findUnique({
    where: { id: invoiceId },
    include: { lines: { include: { poLine: true } } },
  })
  if (!invoice || !invoice.poId || invoice.type !== "INVOICE") return null
  if (!["PENDING", "MATCHED", "MISMATCHED"].includes(invoice.status)) return invoice.status

  const issues: string[] = []
  for (const line of invoice.lines) {
    if (!line.poLine) {
      issues.push(`"${line.description ?? "line"}" is not on the purchase order`)
      continue
    }
    const poPrice = Number(line.poLine.unitPrice)
    const price = Number(line.unitPrice)
    if (poPrice > 0 && (Math.abs(price - poPrice) / poPrice) * 100 > PRICE_TOLERANCE_PERCENT) {
      issues.push(`${line.poLine.description}: price ${price} vs PO ${poPrice}`)
    }
    const allowed = Number(line.poLine.qty) * (1 + QTY_TOLERANCE_PERCENT / 100)
    const received = Number(line.poLine.receivedQty)
    if (Number(line.qty) > allowed) issues.push(`${line.poLine.description}: invoiced more than ordered`)
    if (Number(line.qty) > received * (1 + QTY_TOLERANCE_PERCENT / 100)) {
      issues.push(`${line.poLine.description}: invoiced ${Number(line.qty)} but only ${received} received`)
    }
  }
  const status = issues.length === 0 ? "MATCHED" : "MISMATCHED"
  await db.supplierInvoice.update({ where: { id: invoiceId }, data: { status } })
  return status
}

/** Recompute amountPaid / status from the payments recorded on an invoice. */
export async function refreshPaymentStatus(orgId: string, invoiceId: string) {
  const db = tenantDb(orgId)
  const invoice = await db.supplierInvoice.findUnique({ where: { id: invoiceId }, include: { payments: true, creditNotes: true } })
  if (!invoice) return null
  const paid = round2(invoice.payments.reduce((s, p) => s + Number(p.amount), 0))
  const credited = round2(
    invoice.creditNotes.filter((c) => c.status !== "CANCELLED").reduce((s, c) => s + Number(c.amount), 0)
  )
  const due = round2(payableAmount(invoice) - credited)
  let status = invoice.status
  if (paid >= due - 0.005 && due > 0) status = "PAID"
  else if (paid > 0) status = "PARTIALLY_PAID"
  else if (invoice.status === "PAID" || invoice.status === "PARTIALLY_PAID") status = "PENDING"
  const updated = await db.supplierInvoice.update({
    where: { id: invoiceId },
    data: {
      amountPaid: paid,
      status,
      paidAt: status === "PAID" ? invoice.payments.reduce<Date | null>((d, p) => (!d || p.paidAt > d ? p.paidAt : d), null) : null,
    },
  })
  if (status === "PENDING" && invoice.poId) await matchInvoiceToPo(orgId, invoiceId)
  return updated
}
