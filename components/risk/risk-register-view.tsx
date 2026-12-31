"use client"

import { useRiskRegister } from "@/hooks/use-risk-register"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { ShieldAlert } from "lucide-react"
import type { StatusTone } from "@/components/status-badge"

const LEVEL_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  LOW: { label: "Low", tone: "success" },
  MEDIUM: { label: "Medium", tone: "warning" },
  HIGH: { label: "High", tone: "brand" },
  CRITICAL: { label: "Critical", tone: "danger" },
}

export function RiskRegisterView() {
  const { data } = useRiskRegister()

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Critical</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-danger">{data.totals.critical}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">High</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand">{data.totals.high}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Medium</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-warning">{data.totals.medium}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Low</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-success">{data.totals.low}</p>
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyState icon={ShieldAlert} title="No risks flagged" description="Risk items are computed live across suppliers, inventory, shipments, and contracts." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Dimension</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Detail</th>
                <th className="px-4 py-3">Level</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, i) => {
                const config = LEVEL_CONFIG[item.level]
                return (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 text-ink-muted">{item.dimension}</td>
                    <td className="px-4 py-3 font-medium text-ink">{item.subject}</td>
                    <td className="px-4 py-3 text-ink-muted">{item.detail}</td>
                    <td className="px-4 py-3">
                      <StatusBadge label={config.label} tone={config.tone} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
