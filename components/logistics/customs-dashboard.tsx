"use client"

import Link from "next/link"
import { FileStack, FilePen, Send, Scale, Wallet, PauseCircle, ShieldCheck, ReceiptText } from "lucide-react"
import { useCustomsDashboard } from "@/hooks/use-customs-dashboard"
import { CUSTOMS_STATUSES } from "@/lib/validations/logistics"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { KpiCard } from "@/components/control-tower/kpi-card"

function fmtMoney(n: number) {
  return n.toLocaleString(undefined, { maximumFractionDigits: 0 })
}

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "faint"> = {
  DRAFT: "faint",
  DOCUMENTS_PENDING: "faint",
  AWAITING_BROKER_REVIEW: "warning",
  SUBMITTED_TO_CUSTOMS: "warning",
  CUSTOMS_QUERY: "danger",
  INSPECTION_REQUIRED: "warning",
  AWAITING_PAYMENT: "warning",
  CUSTOMS_RELEASED: "success",
  CLEARED_FOR_EXIT: "success",
  IN_TRANSIT: "success",
  ARRIVED_AT_DESTINATION: "success",
  CUSTOMS_CLOSURE_COMPLETE: "success",
}

export function CustomsDashboard() {
  const { data } = useCustomsDashboard()
  const { alerts, declarationStats } = data

  const alertCount =
    alerts.needsAttention.length + alerts.missingHsCode.length + alerts.missingWeight.length + alerts.expiringCarrierDocuments.length + alerts.expiringPermits.length

  const inFlight =
    (declarationStats.byStatus.SUBMITTED ?? 0) + (declarationStats.byStatus.UNDER_ASSESSMENT ?? 0) + (declarationStats.byStatus.UNDER_REVIEW ?? 0)

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Customs declarations</h2>
          <Link href="/dashboard/logistics/customs/declarations" className="text-sm font-medium text-brand hover:underline">
            View all declarations →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          <KpiCard label="Total declarations" value={String(declarationStats.total)} icon={FileStack} accent="brand" href="/dashboard/logistics/customs/declarations" />
          <KpiCard label="Draft" value={String(declarationStats.byStatus.DRAFT ?? 0)} icon={FilePen} accent="secondary" href="/dashboard/logistics/customs/declarations?status=DRAFT" />
          <KpiCard label="In flight" value={String(inFlight)} icon={Send} accent={inFlight > 0 ? "warning" : "teal"} />
          <KpiCard
            label="Awaiting payment"
            value={String(declarationStats.byStatus.AWAITING_PAYMENT ?? 0)}
            icon={Wallet}
            accent={(declarationStats.byStatus.AWAITING_PAYMENT ?? 0) > 0 ? "warning" : "success"}
          />
          <KpiCard label="On hold" value={String(declarationStats.onHold)} icon={PauseCircle} accent={declarationStats.onHold > 0 ? "danger" : "success"} />
          <KpiCard
            label="Released / cleared"
            value={String((declarationStats.byStatus.RELEASED ?? 0) + (declarationStats.byStatus.CLEARED ?? 0))}
            icon={ShieldCheck}
            accent="success"
          />
          <KpiCard label="Total duty" value={fmtMoney(declarationStats.totalDuty)} icon={Scale} accent="secondary" />
          <KpiCard label="Total taxes" value={fmtMoney(declarationStats.totalTaxes)} icon={ReceiptText} accent="secondary" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Shipments by customs status</CardTitle>
          <CardDescription>{data.totalShipmentsTracked} shipment(s) with a customs status set</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {CUSTOMS_STATUSES.map((s) => (
            <div key={s}>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{s.replaceAll("_", " ")}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{data.statusCounts[s] ?? 0}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Compliance alerts</CardTitle>
          <CardDescription>{alertCount === 0 ? "Nothing needs attention right now." : `${alertCount} item(s) need attention`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {alerts.needsAttention.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Shipments stuck in customs</p>
              <ul className="space-y-1.5">
                {alerts.needsAttention.map((s) => (
                  <li key={s.id} className="flex items-center justify-between text-sm">
                    <Link href={`/dashboard/logistics/shipments/${s.id}`} className="text-ink hover:text-brand">
                      {s.referenceNumber ?? s.id}
                    </Link>
                    <StatusBadge label={(s.customsStatus ?? "").replaceAll("_", " ")} tone={STATUS_TONE[s.customsStatus ?? ""] ?? "faint"} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alerts.missingHsCode.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Missing HS code on cargo lines</p>
              <ul className="space-y-1.5">
                {alerts.missingHsCode.map((s) => (
                  <li key={s.id} className="text-sm">
                    <Link href={`/dashboard/logistics/shipments/${s.id}`} className="text-ink hover:text-brand">
                      {s.referenceNumber ?? s.id}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alerts.missingWeight.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Missing weight on cargo lines</p>
              <ul className="space-y-1.5">
                {alerts.missingWeight.map((s) => (
                  <li key={s.id} className="text-sm">
                    <Link href={`/dashboard/logistics/shipments/${s.id}`} className="text-ink hover:text-brand">
                      {s.referenceNumber ?? s.id}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alerts.expiringCarrierDocuments.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Carrier documents expiring / expired</p>
              <ul className="space-y-1.5">
                {alerts.expiringCarrierDocuments.map((d) => (
                  <li key={d.documentId} className="flex items-center justify-between text-sm">
                    <Link href={`/dashboard/logistics/carriers/${d.carrierId}`} className="text-ink hover:text-brand">
                      {d.carrierName} — {d.type.replaceAll("_", " ")}
                    </Link>
                    <StatusBadge label={d.status === "expired" ? "Expired" : "Expiring soon"} tone={d.status === "expired" ? "danger" : "warning"} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alerts.expiringPermits.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Permits expiring / expired</p>
              <ul className="space-y-1.5">
                {alerts.expiringPermits.map((p) => (
                  <li key={p.id} className="flex items-center justify-between text-sm">
                    <Link href="/dashboard/logistics/permits" className="text-ink hover:text-brand">
                      {p.type.replaceAll("_", " ")} {p.permitNumber ? `· ${p.permitNumber}` : ""}
                    </Link>
                    <StatusBadge label={p.status === "expired" ? "Expired" : "Expiring soon"} tone={p.status === "expired" ? "danger" : "warning"} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alertCount === 0 && <p className="text-sm text-ink-faint">No compliance issues detected.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
