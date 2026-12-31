"use client"

import { Suspense } from "react"
import { Wallet, ClipboardList, Hourglass, FileSearch, ListChecks, Timer } from "lucide-react"

import { useProcurementDashboard } from "@/hooks/use-procurement-dashboard"
import { KpiCard, type KpiAccent } from "@/components/control-tower/kpi-card"
import { AlertList } from "@/components/control-tower/alert-list"
import { SpendByCategoryChart } from "@/components/procurement/spend-by-category-chart"
import { SpendTrendChart } from "@/components/control-tower/spend-trend-chart"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorBoundary } from "@/components/error-boundary"

export function ProcurementDashboard() {
  const { data } = useProcurementDashboard()

  const pendingApprovalAccent: KpiAccent = data.pendingApprovals > 0 ? "warning" : "success"

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Total committed spend" value={data.totalSpend.toFixed(0)} icon={Wallet} accent="secondary" href="/dashboard/procurement/spend" />
        <KpiCard label="Open POs" value={String(data.openPOs)} icon={ClipboardList} accent="purple" href="/dashboard/procurement/purchase-orders" />
        <KpiCard label="Pending approvals" value={String(data.pendingApprovals)} icon={Hourglass} accent={pendingApprovalAccent} href="/dashboard/procurement/purchase-orders" />
        <KpiCard label="Open RFQs" value={String(data.openRFQs)} icon={FileSearch} accent="purple" href="/dashboard/procurement/rfqs" />
        <KpiCard label="Active requisitions" value={String(data.activeRequisitions)} icon={ListChecks} accent="secondary" href="/dashboard/procurement/requisitions" />
        <KpiCard label="Avg supplier lead time (days)" value={data.avgLeadTimeDays != null ? String(data.avgLeadTimeDays) : "—"} icon={Timer} accent="secondary" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spend by category</CardTitle>
            <CardDescription>Committed purchase order spend grouped by product category.</CardDescription>
          </CardHeader>
          <CardContent>
            <SpendByCategoryChart />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spend trend</CardTitle>
            <CardDescription>Committed purchase order spend by month.</CardDescription>
          </CardHeader>
          <CardContent>
            <ErrorBoundary>
              <Suspense fallback={<Skeleton className="h-56 w-full" />}>
                <SpendTrendChart />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What needs your attention</CardTitle>
          <CardDescription>Pending approvals, overdue RFQs and requisitions stuck after approval.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertList alerts={data.alerts} emptyMessage="No open procurement issues right now." />
        </CardContent>
      </Card>
    </div>
  )
}
