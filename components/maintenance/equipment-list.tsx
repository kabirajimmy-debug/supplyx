"use client"

import Link from "next/link"

import { useEquipmentList } from "@/hooks/use-maintenance"
import { StatusBadge } from "@/components/status-badge"
import { EQUIPMENT_STATUS_CONFIG, EQUIPMENT_CRITICALITY_CONFIG } from "@/lib/status-config"

export function EquipmentList() {
  const { data } = useEquipmentList()

  if (data.equipment.length === 0) {
    return <p className="text-sm text-ink-faint">No equipment registered yet.</p>
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.equipment.map((e) => {
        const config = EQUIPMENT_STATUS_CONFIG[e.status] ?? { label: e.status, tone: "faint" as const }
        const criticalityConfig = EQUIPMENT_CRITICALITY_CONFIG[e.criticality] ?? { label: e.criticality, tone: "faint" as const }
        return (
          <Link key={e.id} href={`/dashboard/maintenance/equipment/${e.id}`} className="block">
            <div className="space-y-2 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-ink">{e.name}</p>
                  <p className="text-xs text-ink-faint">{e.assetNumber ?? "No asset number"}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge label={config.label} tone={config.tone} />
                  <StatusBadge label={criticalityConfig.label} tone={criticalityConfig.tone} />
                </div>
              </div>
              <p className="text-sm text-ink-muted">{e.location ?? e.workCenter?.name ?? "No location on file"}</p>
              <p className="text-xs text-ink-faint">{e._count.workOrders} work order(s)</p>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
