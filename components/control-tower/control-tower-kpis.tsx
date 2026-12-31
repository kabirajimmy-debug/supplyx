"use client"

import {
  Wallet,
  ClipboardList,
  Clock,
  Ship,
  AlertTriangle,
  Boxes,
  PackageX,
  Star,
  TrendingUp,
  Timer,
  CheckCircle2,
  ShieldAlert,
  FileWarning,
} from "lucide-react"

import { useControlTower } from "@/hooks/use-control-tower"
import { useSpendAnalysis } from "@/hooks/use-spend-analysis"
import { KpiCard, type KpiAccent } from "@/components/control-tower/kpi-card"

/** Real month-over-month spend delta from actual PO history — omitted (not faked) unless at least two months of data exist. */
function useSpendTrend() {
  const { data } = useSpendAnalysis()
  if (data.byMonth.length < 2) return undefined
  const [prev, current] = data.byMonth.slice(-2)
  if (prev.amount === 0) return undefined
  const deltaPercent = ((current.amount - prev.amount) / prev.amount) * 100
  return { deltaPercent, label: "vs previous month" }
}

export function ControlTowerKpis() {
  const { data } = useControlTower()
  const spendTrend = useSpendTrend()

  const delayedPoAccent: KpiAccent = data.delayedPOs > 0 ? "warning" : "success"
  const delayedShipmentAccent: KpiAccent = data.delayedShipments > 0 ? "danger" : "success"
  const stockoutAccent: KpiAccent = data.stockouts > 0 ? "danger" : "success"
  const riskAccent: KpiAccent = data.avgRiskScore == null ? "secondary" : data.avgRiskScore >= 60 ? "maroon" : data.avgRiskScore >= 40 ? "warning" : "success"
  const customsExceptionsAccent: KpiAccent = data.customsExceptions > 0 ? "warning" : "success"

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      <KpiCard label="Total spend (committed)" value={data.totalSpend.toFixed(0)} icon={Wallet} accent="secondary" href="/dashboard/procurement/spend" trend={spendTrend} />
      <KpiCard label="Open POs" value={String(data.openPOs)} icon={ClipboardList} accent="purple" href="/dashboard/procurement/purchase-orders" />
      <KpiCard label="Delayed POs" value={String(data.delayedPOs)} icon={Clock} accent={delayedPoAccent} href="/dashboard/procurement/purchase-orders" />
      <KpiCard label="Active shipments" value={String(data.activeShipments)} icon={Ship} accent="teal" href="/dashboard/logistics/shipments" />
      <KpiCard label="Delayed shipments" value={String(data.delayedShipments)} icon={AlertTriangle} accent={delayedShipmentAccent} href="/dashboard/logistics/shipments" />
      <KpiCard label="Inventory value" value={data.inventoryValue.toFixed(0)} icon={Boxes} accent="success" href="/dashboard/inventory" />
      <KpiCard label="Stockouts" value={String(data.stockouts)} icon={PackageX} accent={stockoutAccent} href="/dashboard/inventory" />
      <KpiCard label="Avg supplier quality" value={data.avgQualityScore != null ? String(data.avgQualityScore) : "—"} icon={Star} accent="secondary" href="/dashboard/suppliers" />
      <KpiCard label="Avg supplier delivery" value={data.avgDeliveryScore != null ? String(data.avgDeliveryScore) : "—"} icon={TrendingUp} accent="secondary" href="/dashboard/suppliers" />
      <KpiCard label="Avg lead time (days)" value={data.avgLeadTimeDays != null ? String(data.avgLeadTimeDays) : "—"} icon={Timer} accent="secondary" />
      <KpiCard label="On-time delivery %" value={data.onTimeDeliveryPercent != null ? `${data.onTimeDeliveryPercent}%` : "—"} icon={CheckCircle2} accent="teal" />
      <KpiCard label="Supplier risk" value={data.avgRiskScore != null ? String(data.avgRiskScore) : "—"} icon={ShieldAlert} accent={riskAccent} href="/dashboard/suppliers" />
      <KpiCard label="Customs exceptions" value={String(data.customsExceptions)} icon={FileWarning} accent={customsExceptionsAccent} href="/dashboard/logistics/customs" />
    </div>
  )
}
