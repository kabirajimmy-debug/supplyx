"use client"

import { useInspections } from "@/hooks/use-quality"
import { StatusBadge } from "@/components/status-badge"
import { INSPECTION_RESULT_CONFIG } from "@/lib/status-config"

export function InspectionsList() {
  const { data } = useInspections()

  if (data.inspections.length === 0) {
    return <p className="text-sm text-ink-faint">No inspections recorded yet.</p>
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Reference</th>
            <th className="px-4 py-3">Inspector</th>
            <th className="px-4 py-3">Result</th>
            <th className="px-4 py-3">When</th>
          </tr>
        </thead>
        <tbody>
          {data.inspections.map((i) => {
            const config = INSPECTION_RESULT_CONFIG[i.result] ?? { label: i.result, tone: "faint" as const }
            return (
              <tr key={i.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 text-ink capitalize">{i.type.toLowerCase().replace("_", " ")}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {i.referenceType} {i.referenceId.slice(-6)}
                </td>
                <td className="px-4 py-3 text-ink-muted">{i.inspectedBy.name}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
                <td className="px-4 py-3 text-ink-muted">{new Date(i.createdAt).toLocaleString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
