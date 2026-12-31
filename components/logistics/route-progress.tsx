import { MapPin, Ship, Plane, Truck, Train } from "lucide-react"
import { SHIPMENT_STATUS_PIPELINE } from "@/lib/providers/carrier-provider"
import { cn } from "@/lib/utils"

const MODE_ICON = { sea: Ship, air: Plane, road: Truck, rail: Train } as const

/**
 * Simplified route visualization (origin -> current leg -> destination as a
 * pipeline progress track), not a literal geographic map — plotting a real
 * map would need a mapping API key and real port coordinates that aren't
 * part of this project's data model.
 */
export function RouteProgress({
  mode,
  originPort,
  destPort,
  status,
}: {
  mode: string
  originPort: string
  destPort: string
  status: string
}) {
  const ModeIcon = MODE_ICON[mode as keyof typeof MODE_ICON] ?? Ship
  const currentIndex = SHIPMENT_STATUS_PIPELINE.indexOf(status as (typeof SHIPMENT_STATUS_PIPELINE)[number])

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between text-sm font-medium text-ink">
        <span className="flex items-center gap-1.5">
          <MapPin className="size-4 text-brand" /> {originPort}
        </span>
        <ModeIcon className="size-4 text-ink-muted" />
        <span className="flex items-center gap-1.5">
          {destPort} <MapPin className="size-4 text-brand" />
        </span>
      </div>
      <div className="flex items-center gap-0.5">
        {SHIPMENT_STATUS_PIPELINE.map((stage, i) => (
          <div
            key={stage}
            className={cn("h-1.5 flex-1 rounded-full bg-muted", i <= currentIndex && "bg-brand")}
            title={stage.replaceAll("_", " ")}
          />
        ))}
      </div>
    </div>
  )
}
