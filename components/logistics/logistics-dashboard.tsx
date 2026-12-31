"use client"

import { Ship, AlertTriangle, Navigation, BadgeCheck, PackageCheck, Container } from "lucide-react"

import { useLogisticsDashboard } from "@/hooks/use-logistics-dashboard"
import { KpiCard, type KpiAccent } from "@/components/control-tower/kpi-card"
import { AlertList } from "@/components/control-tower/alert-list"
import { MovementsBoard } from "@/components/logistics/movements-board"
import { ShipmentsByStatusChart } from "@/components/logistics/shipments-by-status-chart"
import { ShipmentsByModeChart } from "@/components/logistics/shipments-by-mode-chart"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export function LogisticsDashboard() {
  const { data } = useLogisticsDashboard()

  const delayedAccent: KpiAccent = data.delayedShipments > 0 ? "danger" : "success"
  const customsAccent: KpiAccent = data.atCustoms > 0 ? "warning" : "success"

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Active shipments" value={String(data.activeShipments)} icon={Ship} accent="teal" href="/dashboard/logistics/shipments" />
        <KpiCard label="Delayed shipments" value={String(data.delayedShipments)} icon={AlertTriangle} accent={delayedAccent} href="/dashboard/logistics/shipments" />
        <KpiCard label="In transit" value={String(data.inTransit)} icon={Navigation} accent="brightBlue" href="/dashboard/logistics/shipments" />
        <KpiCard label="At customs" value={String(data.atCustoms)} icon={BadgeCheck} accent={customsAccent} href="/dashboard/logistics/customs" />
        <KpiCard label="Delivered this month" value={String(data.deliveredThisMonth)} icon={PackageCheck} accent="success" href="/dashboard/logistics/shipments" />
        <KpiCard label="Total containers" value={String(data.totalContainers)} icon={Container} accent="secondary" />
      </div>

      <MovementsBoard />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shipments by status</CardTitle>
            <CardDescription>Every shipment, grouped by its current stage.</CardDescription>
          </CardHeader>
          <CardContent>
            <ShipmentsByStatusChart />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shipments by mode</CardTitle>
            <CardDescription>Sea, air, road and rail volumes.</CardDescription>
          </CardHeader>
          <CardContent>
            <ShipmentsByModeChart />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What needs your attention</CardTitle>
          <CardDescription>Delayed shipments, customs exceptions, missing HS codes and expiring carrier documents.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertList alerts={data.alerts} emptyMessage="No open logistics issues right now." />
        </CardContent>
      </Card>
    </div>
  )
}
