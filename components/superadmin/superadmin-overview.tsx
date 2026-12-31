"use client"

import { Building2, CheckCircle2, Clock, Ban, Sparkles, Users, DollarSign, TrendingUp } from "lucide-react"

import { useSuperAdminOverview } from "@/hooks/use-superadmin"
import { KpiCard } from "@/components/control-tower/kpi-card"
import { SuperAdminGrowthChart } from "@/components/superadmin/superadmin-growth-chart"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

function fmtMoney(n: number) {
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

export function SuperAdminOverview() {
  const { data } = useSuperAdminOverview()
  const { statusCounts } = data

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        <KpiCard label="Total organisations" value={String(data.totalOrganizations)} icon={Building2} accent="brand" />
        <KpiCard label="Active organisations" value={String(statusCounts.ACTIVE)} icon={CheckCircle2} accent="success" />
        <KpiCard label="Pending organisations" value={String(statusCounts.PENDING)} icon={Clock} accent={statusCounts.PENDING > 0 ? "warning" : "success"} href="/superadmin/organizations?status=PENDING" />
        <KpiCard label="Trial organisations" value={String(statusCounts.TRIAL)} icon={Sparkles} accent="teal" />
        <KpiCard label="Suspended organisations" value={String(statusCounts.SUSPENDED)} icon={Ban} accent={statusCounts.SUSPENDED > 0 ? "danger" : "success"} />
        <KpiCard label="Active subscriptions" value={String(data.activeSubscriptions)} icon={TrendingUp} accent="purple" />
        <KpiCard label="Monthly recurring revenue" value={fmtMoney(data.monthlyRecurringRevenue)} icon={DollarSign} accent="secondary" />
        <KpiCard label="Annual recurring revenue" value={fmtMoney(data.annualRecurringRevenue)} icon={DollarSign} accent="secondary" />
        <KpiCard label="Total platform users" value={String(data.totalUsers)} icon={Users} accent="indigo" />
        <KpiCard label="Active users" value={String(data.activeUsers)} icon={Users} accent="teal" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Organisation growth</CardTitle>
            <CardDescription>New organisations registered by month.</CardDescription>
          </CardHeader>
          <CardContent>
            <SuperAdminGrowthChart data={data.orgGrowth} color="blue" label="organisation(s)" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">User growth</CardTitle>
            <CardDescription>New platform users by month.</CardDescription>
          </CardHeader>
          <CardContent>
            <SuperAdminGrowthChart data={data.userGrowth} color="purple" label="user(s)" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
