"use client"

import Link from "next/link"
import { ClipboardList } from "lucide-react"

import { useRequisitions } from "@/hooks/use-requisitions"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { REQUISITION_STATUS_CONFIG } from "@/lib/status-config"

export function RequisitionsList() {
  const { data } = useRequisitions()

  if (data.requisitions.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No requisitions yet"
        description="Create a requisition to start the procure-to-pay workflow."
        action={
          <Button render={<Link href="/dashboard/procurement/requisitions/new" />} nativeButton={false}>
            New requisition
          </Button>
        }
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Requester</th>
            <th className="px-4 py-3">Department</th>
            <th className="px-4 py-3">Lines</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Created</th>
          </tr>
        </thead>
        <tbody>
          {data.requisitions.map((r) => {
            const config = REQUISITION_STATUS_CONFIG[r.status] ?? { label: r.status, tone: "faint" as const }
            return (
              <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/procurement/requisitions/${r.id}`} className="font-medium text-ink hover:text-brand">
                    {r.requestedBy.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">{r.department ?? "—"}</td>
                <td className="px-4 py-3 text-ink-muted">{r.lines.length}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
                <td className="px-4 py-3 text-ink-muted">{new Date(r.createdAt).toLocaleDateString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
