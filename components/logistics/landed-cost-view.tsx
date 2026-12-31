"use client"

import { useLandedCost } from "@/hooks/use-shipments"

export function LandedCostView({ shipmentId }: { shipmentId: string }) {
  const { data } = useLandedCost(shipmentId)

  const rows = [
    { label: "Purchase cost", value: data.purchaseCost },
    { label: "Freight", value: data.freight },
    { label: "Insurance", value: data.insurance },
    { label: "Duty", value: data.duty },
    { label: "Tax", value: data.tax },
    { label: "Handling", value: data.handling },
    { label: "Other", value: data.other },
  ]

  return (
    <div className="space-y-2 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between">
          <span className="text-ink-muted">{r.label}</span>
          <span className="tabular-nums text-ink">{r.value.toFixed(2)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-border pt-2 font-semibold">
        <span className="text-ink">Landed cost</span>
        <span className="tabular-nums text-ink">{data.landedCost.toFixed(2)}</span>
      </div>
    </div>
  )
}
