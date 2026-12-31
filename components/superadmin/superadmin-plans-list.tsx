"use client"

import Link from "next/link"
import { Layers, Plus } from "lucide-react"

import { useSuperAdminPlans } from "@/hooks/use-superadmin-plans"
import { MODULE_LABELS, type ModuleKey } from "@/lib/modules"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"

function fmtMoney(value: string | null) {
  if (value == null) return "—"
  return `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
}

export function SuperAdminPlansList() {
  const { data } = useSuperAdminPlans()

  if (data.plans.length === 0) {
    return (
      <EmptyState
        icon={Layers}
        title="No subscription plans yet"
        description="Create your first plan to start assigning entitlements to organisations."
        action={
          <Button render={<Link href="/superadmin/plans/new" />} nativeButton={false}>
            <Plus className="size-4" /> New plan
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button render={<Link href="/superadmin/plans/new" />} nativeButton={false}>
          <Plus className="size-4" /> New plan
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {data.plans.map((plan) => (
          <Card key={plan.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{plan.name}</CardTitle>
                <div className="flex gap-1.5">
                  {plan.isDefault && <StatusBadge label="Default" tone="info" />}
                  <StatusBadge label={plan.isActive ? "Active" : "Inactive"} tone={plan.isActive ? "success" : "faint"} />
                </div>
              </div>
              <CardDescription>{plan.description ?? plan.key}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-muted">Monthly</span>
                <span className="font-medium tabular-nums text-ink">{fmtMoney(plan.monthlyPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Annual</span>
                <span className="font-medium tabular-nums text-ink">{fmtMoney(plan.annualPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Max users</span>
                <span className="font-medium tabular-nums text-ink">{plan.maxUsers ?? "Unlimited"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Organisations on this plan</span>
                <span className="font-medium tabular-nums text-ink">{plan._count?.organizations ?? 0}</span>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Modules ({plan.modules.length})</p>
                <p className="text-xs text-ink-faint">
                  {plan.modules.length === 0 ? "None" : plan.modules.map((m) => MODULE_LABELS[m as ModuleKey] ?? m).join(", ")}
                </p>
              </div>
              <Button variant="outline" size="sm" className="w-full" render={<Link href={`/superadmin/plans/${plan.id}/edit`} />} nativeButton={false}>
                Edit plan
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
