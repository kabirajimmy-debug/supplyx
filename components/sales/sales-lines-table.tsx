"use client"

import type { SalesLine } from "@/hooks/use-sales"
import { lineAmounts } from "@/lib/commerce"

export function SalesLinesTable({ lines }: { lines: SalesLine[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Description</th>
            <th className="px-4 py-3">HS / origin</th>
            <th className="px-4 py-3 text-right">Qty</th>
            <th className="px-4 py-3 text-right">Unit price</th>
            <th className="px-4 py-3 text-right">Disc.</th>
            <th className="px-4 py-3 text-right">Tax</th>
            <th className="px-4 py-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="border-b border-border last:border-0">
              <td className="px-4 py-3 text-ink">
                {l.description}
                {l.product?.sku && <span className="block text-xs text-ink-faint">{l.product.sku}</span>}
              </td>
              <td className="px-4 py-3 text-ink-muted">{[l.hsCode, l.countryOfOrigin].filter(Boolean).join(" · ") || "—"}</td>
              <td className="px-4 py-3 text-right tabular-nums text-ink-muted">
                {Number(l.qty)} {l.uom ?? ""}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{Number(l.unitPrice).toFixed(2)}</td>
              <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{l.discountPercent ? `${Number(l.discountPercent)}%` : "—"}</td>
              <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{l.taxRatePercent ? `${Number(l.taxRatePercent)}%` : "—"}</td>
              <td className="px-4 py-3 text-right tabular-nums text-ink">{lineAmounts(l).net.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
