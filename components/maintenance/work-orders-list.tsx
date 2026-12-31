"use client"

import Link from "next/link"

import { useWorkOrders } from "@/hooks/use-maintenance"
import { StatusBadge } from "@/components/status-badge"
import { WORK_ORDER_STATUS_CONFIG, WORK_ORDER_PRIORITY_CONFIG } from "@/lib/status-config"

export function WorkOrdersList() {
  const { data } = useWorkOrders()

  if (data.workOrders.length === 0) {
    return <p className="text-sm text-ink-faint">No work orders yet.</p>
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Work order</th>
            <th className="px-4 py-3">Equipment</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Scheduled</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.workOrders.map((o) => {
            const config = WORK_ORDER_STATUS_CONFIG[o.status] ?? { label: o.status, tone: "faint" as const }
            const priorityConfig = WORK_ORDER_PRIORITY_CONFIG[o.priority] ?? { label: o.priority, tone: "faint" as const }
            const isOverdue = o.scheduledCompletionAt && new Date(o.scheduledCompletionAt) < new Date() && o.status !== "COMPLETED" && o.status !== "CANCELLED"
            return (
              <tr key={o.id} className="border-b border-border last:border-0 hover:bg-muted">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/maintenance/work-orders/${o.id}`} className="font-medium text-ink hover:underline">
                    {o.workOrderNumber ?? "Work order"}
                  </Link>
                  {o.title && <p className="text-xs text-ink-muted">{o.title}</p>}
                </td>
                <td className="px-4 py-3 text-ink-muted">{o.equipment.assetNumber ?? o.equipment.name}</td>
                <td className="px-4 py-3 text-ink-muted">{o.type === "PM" ? "Preventive" : "Corrective"}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={priorityConfig.label} tone={priorityConfig.tone} />
                </td>
                <td className="px-4 py-3 text-ink-muted">
                  {o.scheduledCompletionAt ? new Date(o.scheduledCompletionAt).toLocaleDateString() : "—"}
                  {isOverdue && <span className="ml-1.5 text-xs font-semibold text-danger">Overdue</span>}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
