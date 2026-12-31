"use client"

import Link from "next/link"
import { Ship } from "lucide-react"

import { useShipments } from "@/hooks/use-shipments"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { RouteProgress } from "@/components/logistics/route-progress"
import { SHIPMENT_STATUS_CONFIG } from "@/lib/status-config"

export function ShipmentsList() {
  const { data } = useShipments()

  if (data.shipments.length === 0) {
    return (
      <EmptyState
        icon={Ship}
        title="No shipments yet"
        description="Create a shipment against a confirmed purchase order to start tracking it."
        action={
          <Button render={<Link href="/dashboard/logistics/shipments/new" />} nativeButton={false}>
            New shipment
          </Button>
        }
      />
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.shipments.map((s) => {
        const config = SHIPMENT_STATUS_CONFIG[s.status] ?? { label: s.status, tone: "faint" as const }
        return (
          <Link key={s.id} href={`/dashboard/logistics/shipments/${s.id}`} className="block">
            <div className="space-y-3 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-ink">{s.referenceNumber ?? `Shipment #${s.id.slice(-6)}`}</span>
                  <p className="text-xs text-ink-muted">{s.po ? `${s.po.poNumber} — ${s.po.supplier.name}` : "No linked PO"}</p>
                </div>
                <StatusBadge label={config.label} tone={config.tone} />
              </div>
              <RouteProgress mode={s.mode} originPort={s.originPort} destPort={s.destPort} status={s.status} />
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>{s.containers.length} container(s)</span>
                <span>{s.eta ? `ETA ${new Date(s.eta).toLocaleDateString()}` : "No ETA"}</span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
