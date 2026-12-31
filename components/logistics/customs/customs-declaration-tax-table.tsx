"use client"

import { resolveTaxTable, type AssessmentSnapshot, type TaxTableRow, type TaxableLineInput } from "@/lib/customs-tax"
import type { CustomsDeclarationDetail } from "@/hooks/use-customs-declarations"
import { StatusBadge } from "@/components/status-badge"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

function money(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * Renders the reference-form duty/VAT/excise table. If the declaration has
 * been assessed, this shows the frozen snapshot verbatim (via
 * resolveTaxTable) — otherwise it's a live preview computed from the current
 * line data, clearly labeled as provisional so nobody mistakes it for a
 * final figure.
 */
export function CustomsDeclarationTaxTable({ declaration }: { declaration: CustomsDeclarationDetail }) {
  const taxableLines: TaxableLineInput[] = declaration.lines.map((line) => ({
    id: line.id,
    itemNumber: line.itemNumber,
    description: line.description,
    invoiceValue: Number(line.invoiceValue ?? 0),
    dutyRatePercent: Number(line.dutyRatePercent ?? 0),
    vatRatePercent: Number(line.vatRatePercent ?? 0),
    exciseRatePercent: Number(line.exciseRatePercent ?? 0),
    otherLevyRatePercent: Number(line.otherLevyRatePercent ?? 0),
    otherLevyLabel: line.otherLevyLabel,
  }))

  const weights: Record<string, number> = {}
  for (const line of declaration.lines) {
    weights[line.id] = Number(line.grossWeightKg ?? 0)
  }

  const { taxTableRows, totals, isFrozen } = resolveTaxTable(
    (declaration.assessmentSnapshot as AssessmentSnapshot | null) ?? null,
    taxableLines,
    {
      freight: Number(declaration.freightAmount ?? 0),
      insurance: Number(declaration.insuranceAmount ?? 0),
      otherCharges: Number(declaration.otherChargesAmount ?? 0),
      basis: (declaration.apportionmentBasis as "VALUE" | "WEIGHT") ?? "VALUE",
    },
    weights
  )

  const columns: SheetColumn<TaxTableRow>[] = [
    { key: "itemNumber", label: "Item #", render: (r) => r.itemNumber },
    { key: "description", label: "Description" },
    { key: "taxType", label: "Tax Type" },
    { key: "taxBase", label: "Tax Base", align: "right", render: (r) => money(r.taxBase) },
    { key: "ratePercent", label: "Rate %", align: "right", render: (r) => `${r.ratePercent}%` },
    { key: "amount", label: "Amount", align: "right", render: (r) => money(r.amount) },
  ]

  return (
    <div className="space-y-3">
      {isFrozen ? (
        <StatusBadge label="Assessed — figures frozen at assessment" tone="success" />
      ) : (
        <StatusBadge label="Provisional — recomputed live, not yet assessed" tone="warning" />
      )}

      {taxTableRows.length === 0 ? (
        <p className="text-sm text-ink-faint">No taxable items yet.</p>
      ) : (
        <SheetTable
          columns={columns}
          rows={taxTableRows}
          getRowKey={(r, i) => `${r.itemNumber}-${r.taxType}-${i}`}
          footer={
            <tfoot>
              <tr className="bg-muted/60 font-semibold">
                <td colSpan={5} className="border border-border px-3 py-2 text-right text-ink">
                  Total taxes
                </td>
                <td className="border border-border px-3 py-2 text-right text-ink tabular-nums">{money(totals.totalTaxes)}</td>
              </tr>
              <tr className="bg-muted/60 font-semibold">
                <td colSpan={5} className="border border-border px-3 py-2 text-right text-ink">
                  Total payable
                </td>
                <td className="border border-border px-3 py-2 text-right text-ink tabular-nums">{money(totals.totalPayable)}</td>
              </tr>
            </tfoot>
          }
        />
      )}
    </div>
  )
}
