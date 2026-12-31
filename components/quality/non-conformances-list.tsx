"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useNonConformances, useAddCorrectiveAction } from "@/hooks/use-quality"
import { StatusBadge } from "@/components/status-badge"
import { NC_STATUS_CONFIG, NC_SEVERITY_CONFIG } from "@/lib/status-config"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

function CorrectiveActionRow({ ncId }: { ncId: string }) {
  const [description, setDescription] = useState("")
  const addAction = useAddCorrectiveAction(ncId)

  async function handleAdd() {
    if (!description.trim()) return
    try {
      await addAction.mutateAsync({ description })
      setDescription("")
      toast.success("Corrective action added")
    } catch {
      toast.error("Couldn't add corrective action")
    }
  }

  return (
    <div className="flex gap-2">
      <Input placeholder="Add a corrective action..." value={description} onChange={(e) => setDescription(e.target.value)} className="text-sm" />
      <Button size="sm" variant="outline" onClick={handleAdd} disabled={addAction.isPending}>
        Add
      </Button>
    </div>
  )
}

export function NonConformancesList() {
  const { data } = useNonConformances()

  if (data.nonConformances.length === 0) {
    return <p className="text-sm text-ink-faint">No non-conformances on record.</p>
  }

  return (
    <div className="space-y-3">
      {data.nonConformances.map((nc) => {
        const statusConfig = NC_STATUS_CONFIG[nc.status] ?? { label: nc.status, tone: "faint" as const }
        const severityConfig = NC_SEVERITY_CONFIG[nc.severity] ?? { label: nc.severity, tone: "faint" as const }
        return (
          <div key={nc.id} className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge label={severityConfig.label} tone={severityConfig.tone} />
                <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
                {nc.supplier && <span className="text-sm text-ink-muted">{nc.supplier.name}</span>}
                {nc.product && <span className="text-sm text-ink-muted">{nc.product.sku}</span>}
              </div>
              <span className="text-xs text-ink-faint">{new Date(nc.createdAt).toLocaleString()}</span>
            </div>
            <p className="text-sm text-ink">{nc.description}</p>
            {nc.correctiveActions.length > 0 && (
              <ul className="space-y-1 pl-4 text-sm text-ink-muted">
                {nc.correctiveActions.map((a) => (
                  <li key={a.id} className="list-disc">
                    {a.description} {a.assignedTo && `— ${a.assignedTo.name}`} ({a.status})
                  </li>
                ))}
              </ul>
            )}
            {nc.status !== "CLOSED" && <CorrectiveActionRow ncId={nc.id} />}
          </div>
        )
      })}
    </div>
  )
}
