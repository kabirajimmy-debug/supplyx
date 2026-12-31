"use client"

import Link from "next/link"
import { AlertTriangle } from "lucide-react"

import { useMaintenanceDashboard } from "@/hooks/use-maintenance-dashboard"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { WORK_ORDER_STATUS_CONFIG, WORK_ORDER_PRIORITY_CONFIG } from "@/lib/status-config"

function Kpi({ label, value, tone }: { label: string; value: string | number; tone?: "danger" | "warning" }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-ink"}`}>
        {value}
      </p>
    </div>
  )
}

function BarList({ title, rows }: { title: string; rows: { label: string; count: number; tone?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.count), 1)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {rows.length === 0 ? (
          <p className="text-sm text-ink-faint">No data yet.</p>
        ) : (
          rows.map((r) => (
            <div key={r.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-ink-muted">{r.label}</span>
                <span className="tabular-nums text-ink">{r.count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}

export function MaintenanceDashboard() {
  const { data } = useMaintenanceDashboard()
  const k = data.kpis

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Kpi label="Total Equipment" value={k.totalEquipment} />
        <Kpi label="Operational" value={k.operational} />
        <Kpi label="Under Maintenance" value={k.underMaintenance} tone="warning" />
        <Kpi label="Out of Service" value={k.outOfService} tone="danger" />
        <Kpi label="Open Work Orders" value={k.openWorkOrders} />
        <Kpi label="In Progress" value={k.inProgressWorkOrders} />
        <Kpi label="Overdue Work Orders" value={k.overdueWorkOrders} tone={k.overdueWorkOrders > 0 ? "danger" : undefined} />
        <Kpi label="Completed This Month" value={k.completedThisMonth} />
        <Kpi label="Upcoming Preventive Maintenance" value={k.upcomingPmCount} />
        <Kpi label="Maintenance Cost This Month" value={`$${k.totalCostThisMonth.toFixed(0)}`} />
        <Kpi label="Downtime This Month" value={`${k.downtimeHoursThisMonth}h`} />
        <Kpi label="Avg Repair Time" value={`${k.avgRepairTimeHours}h`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <BarList title="Work orders by status" rows={data.workOrdersByStatus.map((r) => ({ label: WORK_ORDER_STATUS_CONFIG[r.status]?.label ?? r.status, count: r.count }))} />
        <BarList title="Work orders by priority" rows={data.workOrdersByPriority.map((r) => ({ label: WORK_ORDER_PRIORITY_CONFIG[r.priority]?.label ?? r.priority, count: r.count }))} />
        <BarList title="Preventive vs corrective" rows={data.pmVsCm.map((r) => ({ label: r.type === "PM" ? "Preventive" : "Corrective", count: r.count }))} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Urgent work orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.urgentWorkOrders.length === 0 ? (
              <p className="text-sm text-ink-faint">Nothing urgent right now.</p>
            ) : (
              data.urgentWorkOrders.map((wo) => {
                const p = WORK_ORDER_PRIORITY_CONFIG[wo.priority] ?? { label: wo.priority, tone: "faint" as const }
                return (
                  <Link key={wo.id} href={`/dashboard/maintenance/work-orders/${wo.id}`} className="flex items-center justify-between rounded-lg px-1 py-1 text-sm hover:bg-muted">
                    <span className="truncate text-ink">{wo.equipment.assetNumber ?? wo.equipment.name}</span>
                    <StatusBadge label={p.label} tone={p.tone} />
                  </Link>
                )
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming maintenance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.upcomingMaintenance.length === 0 ? (
              <p className="text-sm text-ink-faint">Nothing scheduled in the next 14 days.</p>
            ) : (
              data.upcomingMaintenance.map((plan) => (
                <div key={plan.id} className="flex items-center justify-between text-sm">
                  <span className="truncate text-ink">{plan.equipment.assetNumber ?? plan.equipment.name}</span>
                  <span className="text-xs text-ink-muted">{plan.nextDueAt ? new Date(plan.nextDueAt).toLocaleDateString() : "—"}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Equipment alerts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.alerts.length === 0 ? (
              <p className="text-sm text-ink-faint">No alerts.</p>
            ) : (
              data.alerts.map((alert, i) => (
                <Link key={i} href={`/dashboard/maintenance/equipment/${alert.equipmentId}`} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-muted">
                  <AlertTriangle className="size-3.5 shrink-0 text-warning" />
                  <span className="truncate text-ink-muted">{alert.message}</span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
