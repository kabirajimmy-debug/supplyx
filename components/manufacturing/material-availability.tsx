"use client"

import { useMaterialAvailability } from "@/hooks/use-manufacturing"
import { StatusBadge } from "@/components/status-badge"

export function MaterialAvailability({ orderId }: { orderId: string }) {
  const { data } = useMaterialAvailability(orderId)

  return (
    <div className="space-y-2">
      {data.hasShortfall && <StatusBadge label="Material shortfall" tone="danger" />}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="px-2 py-2">Component</th>
              <th className="px-2 py-2">Required</th>
              <th className="px-2 py-2">Available</th>
              <th className="px-2 py-2">Shortfall</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((l) => (
              <tr key={l.componentProductId} className="border-b border-border last:border-0">
                <td className="px-2 py-2 text-ink">
                  {l.name} <span className="text-ink-faint">({l.sku})</span>
                </td>
                <td className="px-2 py-2 tabular-nums text-ink-muted">{l.required}</td>
                <td className="px-2 py-2 tabular-nums text-ink-muted">{l.available}</td>
                <td className="px-2 py-2 tabular-nums">
                  {l.shortfall > 0 ? <span className="font-medium text-danger">{l.shortfall}</span> : "0"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
