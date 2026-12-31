"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus, RefreshCw, CalendarClock } from "lucide-react"

import { useMaintenancePlans, useRunPmGeneration } from "@/hooks/use-maintenance-plans"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { MaintenancePlanForm } from "@/components/maintenance/maintenance-plan-form"

export function MaintenancePlansList() {
  const { data } = useMaintenancePlans()
  const [showForm, setShowForm] = useState(false)
  const runGeneration = useRunPmGeneration()

  async function handleRunGeneration() {
    try {
      const result = await runGeneration.mutateAsync()
      toast.success(result.count > 0 ? `Generated ${result.count} work order(s)` : "Nothing due right now")
    } catch {
      toast.error("Couldn't run generation")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="outline" onClick={handleRunGeneration} disabled={runGeneration.isPending}>
          <RefreshCw className="size-4" /> {runGeneration.isPending ? "Running..." : "Run PM generation now"}
        </Button>
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> New plan
          </Button>
        )}
      </div>

      {showForm && <MaintenancePlanForm onDone={() => setShowForm(false)} />}

      {data.plans.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No maintenance plans yet" description="Create a plan to auto-generate recurring preventive work orders." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Equipment</th>
                <th className="px-4 py-3">Frequency</th>
                <th className="px-4 py-3">Next due</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.plans.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">{p.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{p.equipment.assetNumber ?? p.equipment.name}</td>
                  <td className="px-4 py-3 text-ink-muted">
                    {p.frequencyType === "TIME" ? `Every ${p.frequencyDays} days` : `Every ${p.frequencyUsage} ${p.usageUnit ?? "units"}`}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{p.nextDueAt ? new Date(p.nextDueAt).toLocaleDateString() : "Not scheduled"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={p.active ? "Active" : "Inactive"} tone={p.active ? "success" : "faint"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
