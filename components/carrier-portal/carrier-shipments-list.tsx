"use client"

import Link from "next/link"
import { Ship } from "lucide-react"

import { useCarrierPortalShipments } from "@/hooks/use-carrier-portal"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { SHIPMENT_STATUS_CONFIG } from "@/lib/status-config"

export function CarrierShipmentsList() {
  const { data } = useCarrierPortalShipments()

  if (data.shipments.length === 0) {
    return <EmptyState icon={Ship} title="No shipments assigned" description="Shipments assigned to you will appear here." />
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Reference</th>
            <th className="px-4 py-3">Route</th>
            <th className="px-4 py-3">Mode</th>
            <th className="px-4 py-3">ETA</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.shipments.map((s) => {
            const config = SHIPMENT_STATUS_CONFIG[s.status] ?? { label: s.status, tone: "faint" as const }
            return (
              <tr key={s.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <Link href={`/carrier-portal/shipments/${s.id}`} className="font-medium text-ink hover:underline">
                    {s.po?.poNumber ?? `#${s.id.slice(-6)}`}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">{s.originPort} &rarr; {s.destPort}</td>
                <td className="px-4 py-3 text-ink-muted uppercase">{s.mode}</td>
                <td className="px-4 py-3 text-ink-muted">{s.eta ? new Date(s.eta).toLocaleDateString() : "—"}</td>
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
