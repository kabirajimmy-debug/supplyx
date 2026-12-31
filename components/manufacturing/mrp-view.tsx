"use client"

import { useMrp } from "@/hooks/use-manufacturing"
import { EmptyState } from "@/components/empty-state"
import { ClipboardList } from "lucide-react"

export function MrpView() {
  const { data } = useMrp()

  if (data.requirements.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No open material requirements"
        description="MRP is calculated from released and in-progress production orders' BOMs against current stock."
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">SKU</th>
            <th className="px-4 py-3">Component</th>
            <th className="px-4 py-3">Required</th>
            <th className="px-4 py-3">Available</th>
            <th className="px-4 py-3">Shortfall</th>
          </tr>
        </thead>
        <tbody>
          {data.requirements.map((r) => (
            <tr key={r.productId} className="border-b border-border last:border-0">
              <td className="px-4 py-3 font-medium text-ink">{r.sku}</td>
              <td className="px-4 py-3 text-ink-muted">{r.name}</td>
              <td className="px-4 py-3 tabular-nums text-ink-muted">{r.required}</td>
              <td className="px-4 py-3 tabular-nums text-ink-muted">{r.available}</td>
              <td className="px-4 py-3 tabular-nums">
                {r.shortfall > 0 ? <span className="font-semibold text-danger">{r.shortfall}</span> : "0"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
