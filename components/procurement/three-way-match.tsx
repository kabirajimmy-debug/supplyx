"use client"

import { useThreeWayMatch } from "@/hooks/use-purchase-orders"
import { StatusBadge } from "@/components/status-badge"
import { MATCH_STATUS_CONFIG } from "@/lib/status-config"

export function ThreeWayMatch({ poId }: { poId: string }) {
  const { data } = useThreeWayMatch(poId)
  const overall = MATCH_STATUS_CONFIG[data.overallStatus] ?? { label: data.overallStatus, tone: "faint" as const }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-ink">Overall match status:</span>
        <StatusBadge label={overall.label} tone={overall.tone} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2">Line</th>
              <th className="px-4 py-2">Ordered</th>
              <th className="px-4 py-2">Received</th>
              <th className="px-4 py-2">Invoiced</th>
              <th className="px-4 py-2">Price match</th>
              <th className="px-4 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line) => {
              const config = MATCH_STATUS_CONFIG[line.status] ?? { label: line.status, tone: "faint" as const }
              return (
                <tr key={line.poLineId} className="border-b border-border last:border-0">
                  <td className="px-4 py-2 text-ink">{line.description}</td>
                  <td className="px-4 py-2 text-ink-muted">{line.orderedQty}</td>
                  <td className="px-4 py-2 text-ink-muted">{line.receivedQty}</td>
                  <td className="px-4 py-2 text-ink-muted">{line.invoicedQty}</td>
                  <td className="px-4 py-2 text-ink-muted">{line.priceMatches ? "Yes" : "No"}</td>
                  <td className="px-4 py-2">
                    <StatusBadge label={config.label} tone={config.tone} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
