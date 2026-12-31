/**
 * Pure customs duty/VAT/excise calculation engine — no Prisma, no I/O, safe
 * to import from both server routes/lib code and client components (the
 * live validation/preview panel calls the same functions the submit-time
 * server guard and the PDF renderer call, so nothing can drift).
 *
 * Tax base is customs value (invoice value + this line's apportioned share
 * of freight/insurance/other charges), not raw invoice value. VAT is levied
 * on (customs value + duty + excise), not on customs value alone — this is
 * deliberately explicit per tax type rather than assumed, since the base
 * expression is the most country-variable part of a customs calculation.
 *
 * Rounding policy: round to 2dp per line per tax type, then sum — never
 * sum-then-round. Apportionment allocates by ratio to all lines except the
 * last, which absorbs the rounding remainder, so allocations always sum
 * exactly to the header charge.
 */

export interface TaxableLineInput {
  id: string
  itemNumber: number
  description: string
  invoiceValue: number
  dutyRatePercent: number
  vatRatePercent: number
  exciseRatePercent: number
  otherLevyRatePercent: number
  otherLevyLabel: string | null
}

export interface ApportionmentInput {
  lines: { id: string; invoiceValue: number; grossWeightKg: number }[]
  freight: number
  insurance: number
  otherCharges: number
  basis: "VALUE" | "WEIGHT"
}

export interface LineAllocation {
  id: string
  freightAllocated: number
  insuranceAllocated: number
  otherChargesAllocated: number
}

export interface LineTaxResult {
  id: string
  customsValue: number
  dutyAmount: number
  vatAmount: number
  exciseAmount: number
  otherLevyAmount: number
  lineTaxTotal: number
}

export interface TaxTableRow {
  itemNumber: number
  description: string
  taxType: string
  taxBase: number
  ratePercent: number
  amount: number
}

export interface DeclarationTaxTotals {
  totalCustomsValue: number
  totalDuty: number
  totalVat: number
  totalExcise: number
  totalOtherLevies: number
  totalTaxes: number
  totalPayable: number
}

export interface AssessmentSnapshot {
  taxTableRows: TaxTableRow[]
  totals: DeclarationTaxTotals
  meta: {
    exchangeRate: number | null
    declarationCurrency: string | null
    computedAt: string
    apportionmentBasis: "VALUE" | "WEIGHT"
  }
}

/** Single rounding policy for the whole engine — round to cents. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/**
 * Spread freight/insurance/other charges across lines by value (default) or
 * weight. All lines except the last get their exact ratio share (rounded);
 * the last line absorbs whatever rounding remainder is left, so the
 * allocations always sum exactly to the header charge — never lose or gain
 * a cent to rounding.
 */
export function apportionCharges({ lines, freight, insurance, otherCharges, basis }: ApportionmentInput): LineAllocation[] {
  if (lines.length === 0) return []

  const weightOf = (l: { invoiceValue: number; grossWeightKg: number }) => (basis === "WEIGHT" ? l.grossWeightKg : l.invoiceValue)
  const totalWeight = lines.reduce((sum, l) => sum + weightOf(l), 0)

  const allocateCharge = (charge: number): number[] => {
    if (charge === 0 || totalWeight <= 0) return lines.map(() => 0)
    const shares = lines.map((l) => roundMoney((weightOf(l) / totalWeight) * charge))
    const remainder = roundMoney(charge - shares.slice(0, -1).reduce((sum, s) => sum + s, 0))
    return [...shares.slice(0, -1), remainder]
  }

  const freightShares = allocateCharge(freight)
  const insuranceShares = allocateCharge(insurance)
  const otherShares = allocateCharge(otherCharges)

  return lines.map((l, i) => ({
    id: l.id,
    freightAllocated: freightShares[i],
    insuranceAllocated: insuranceShares[i],
    otherChargesAllocated: otherShares[i],
  }))
}

/** Computes one line's customs value and per-tax-type amounts. Base for each tax type is explicit, not assumed. */
export function computeLineTaxes(line: TaxableLineInput, allocation: Pick<LineAllocation, "freightAllocated" | "insuranceAllocated" | "otherChargesAllocated">): LineTaxResult {
  const customsValue = roundMoney(line.invoiceValue + allocation.freightAllocated + allocation.insuranceAllocated + allocation.otherChargesAllocated)

  const dutyAmount = roundMoney(customsValue * (line.dutyRatePercent / 100))
  const exciseAmount = roundMoney(customsValue * (line.exciseRatePercent / 100))
  // VAT base = customs value + duty + excise, not customs value alone.
  const vatAmount = roundMoney((customsValue + dutyAmount + exciseAmount) * (line.vatRatePercent / 100))
  const otherLevyAmount = roundMoney(customsValue * (line.otherLevyRatePercent / 100))

  return {
    id: line.id,
    customsValue,
    dutyAmount,
    vatAmount,
    exciseAmount,
    otherLevyAmount,
    lineTaxTotal: roundMoney(dutyAmount + vatAmount + exciseAmount + otherLevyAmount),
  }
}

/** Full declaration-level computation: apportion charges, compute each line, build the reference-form tax table rows and header totals. */
export function computeDeclarationTaxes(
  lines: TaxableLineInput[],
  charges: { freight: number; insurance: number; otherCharges: number; basis: "VALUE" | "WEIGHT" },
  weights: Record<string, number> = {}
): { results: LineTaxResult[]; taxTableRows: TaxTableRow[]; totals: DeclarationTaxTotals } {
  const allocations = apportionCharges({
    lines: lines.map((l) => ({ id: l.id, invoiceValue: l.invoiceValue, grossWeightKg: weights[l.id] ?? 0 })),
    freight: charges.freight,
    insurance: charges.insurance,
    otherCharges: charges.otherCharges,
    basis: charges.basis,
  })
  const allocationById = new Map(allocations.map((a) => [a.id, a]))

  const results = lines.map((line) => computeLineTaxes(line, allocationById.get(line.id) ?? { freightAllocated: 0, insuranceAllocated: 0, otherChargesAllocated: 0 }))

  const taxTableRows: TaxTableRow[] = []
  for (const line of lines) {
    const result = results.find((r) => r.id === line.id)!
    if (line.dutyRatePercent > 0 || result.dutyAmount > 0) {
      taxTableRows.push({ itemNumber: line.itemNumber, description: line.description, taxType: "CUSTOMS DUTY", taxBase: result.customsValue, ratePercent: line.dutyRatePercent, amount: result.dutyAmount })
    }
    if (line.exciseRatePercent > 0 || result.exciseAmount > 0) {
      taxTableRows.push({ itemNumber: line.itemNumber, description: line.description, taxType: "EXCISE DUTY", taxBase: result.customsValue, ratePercent: line.exciseRatePercent, amount: result.exciseAmount })
    }
    if (line.vatRatePercent > 0 || result.vatAmount > 0) {
      taxTableRows.push({ itemNumber: line.itemNumber, description: line.description, taxType: "VAT", taxBase: roundMoney(result.customsValue + result.dutyAmount + result.exciseAmount), ratePercent: line.vatRatePercent, amount: result.vatAmount })
    }
    if (line.otherLevyRatePercent > 0 || result.otherLevyAmount > 0) {
      taxTableRows.push({ itemNumber: line.itemNumber, description: line.description, taxType: line.otherLevyLabel || "OTHER LEVY", taxBase: result.customsValue, ratePercent: line.otherLevyRatePercent, amount: result.otherLevyAmount })
    }
  }

  const totals: DeclarationTaxTotals = {
    totalCustomsValue: roundMoney(results.reduce((sum, r) => sum + r.customsValue, 0)),
    totalDuty: roundMoney(results.reduce((sum, r) => sum + r.dutyAmount, 0)),
    totalVat: roundMoney(results.reduce((sum, r) => sum + r.vatAmount, 0)),
    totalExcise: roundMoney(results.reduce((sum, r) => sum + r.exciseAmount, 0)),
    totalOtherLevies: roundMoney(results.reduce((sum, r) => sum + r.otherLevyAmount, 0)),
    totalTaxes: roundMoney(results.reduce((sum, r) => sum + r.lineTaxTotal, 0)),
    totalPayable: 0,
  }
  totals.totalPayable = totals.totalTaxes

  return { results, taxTableRows, totals }
}

export function buildAssessmentSnapshot(
  taxTableRows: TaxTableRow[],
  totals: DeclarationTaxTotals,
  meta: { exchangeRate: number | null; declarationCurrency: string | null; apportionmentBasis: "VALUE" | "WEIGHT" }
): AssessmentSnapshot {
  return {
    taxTableRows,
    totals,
    meta: { ...meta, computedAt: new Date().toISOString() },
  }
}

/**
 * The single branch every renderer (PDF, on-screen preview, detail page)
 * must call: if the declaration was assessed, render the frozen snapshot
 * verbatim; otherwise compute live from current line data. This is what
 * makes drift between a printed tax table and its own header total
 * impossible — nobody should call computeDeclarationTaxes directly for
 * rendering an already-assessed declaration.
 */
export function resolveTaxTable(
  assessmentSnapshot: AssessmentSnapshot | null,
  lines: TaxableLineInput[],
  charges: { freight: number; insurance: number; otherCharges: number; basis: "VALUE" | "WEIGHT" },
  weights: Record<string, number> = {}
): { taxTableRows: TaxTableRow[]; totals: DeclarationTaxTotals; isFrozen: boolean } {
  if (assessmentSnapshot) {
    return { taxTableRows: assessmentSnapshot.taxTableRows, totals: assessmentSnapshot.totals, isFrozen: true }
  }
  const { taxTableRows, totals } = computeDeclarationTaxes(lines, charges, weights)
  return { taxTableRows, totals, isFrozen: false }
}
