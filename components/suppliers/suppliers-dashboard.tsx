"use client"

import { Truck, ShieldCheck, Star, TrendingUp, ShieldAlert, UserCheck } from "lucide-react"

import { useSuppliersDashboard } from "@/hooks/use-suppliers-dashboard"
import { KpiCard, type KpiAccent } from "@/components/control-tower/kpi-card"
import { AlertList } from "@/components/control-tower/alert-list"
import { SuppliersStatusChart } from "@/components/suppliers/suppliers-status-chart"
import { SuppliersTopSpendChart } from "@/components/suppliers/suppliers-top-spend-chart"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export function SuppliersDashboard() {
  const { data } = useSuppliersDashboard()

  const riskAccent: KpiAccent = data.avgRiskScore == null ? "secondary" : data.avgRiskScore >= 60 ? "maroon" : data.avgRiskScore >= 40 ? "warning" : "success"
  const pendingAccent: KpiAccent = data.pendingVerification > 0 ? "warning" : "success"

  return (
    <div className="mb-6 space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Active suppliers" value={String(data.activeSuppliers)} icon={Truck} accent="brightBlue" />
        <KpiCard label="Avg quality score" value={data.avgQualityScore != null ? String(data.avgQualityScore) : "—"} icon={Star} accent="secondary" />
        <KpiCard label="Avg delivery score" value={data.avgDeliveryScore != null ? String(data.avgDeliveryScore) : "—"} icon={TrendingUp} accent="teal" />
        <KpiCard label="Avg risk score" value={data.avgRiskScore != null ? String(data.avgRiskScore) : "—"} icon={ShieldAlert} accent={riskAccent} />
        <KpiCard label="Pending verification" value={String(data.pendingVerification)} icon={UserCheck} accent={pendingAccent} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status distribution</CardTitle>
            <CardDescription>Every supplier, grouped by onboarding/verification stage.</CardDescription>
          </CardHeader>
          <CardContent>
            <SuppliersStatusChart />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top suppliers by spend</CardTitle>
            <CardDescription>Committed purchase order spend, top 5.</CardDescription>
          </CardHeader>
          <CardContent>
            <SuppliersTopSpendChart />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="size-4 text-brand" /> What needs your attention
          </CardTitle>
          <CardDescription>Suppliers below risk/quality thresholds and certifications expiring soon.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertList alerts={data.alerts} emptyMessage="No open supplier issues right now." />
        </CardContent>
      </Card>
    </div>
  )
}
