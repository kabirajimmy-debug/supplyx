"use client"

import Link from "next/link"
import { ChevronRight, Truck, Ship, BadgeCheck, Warehouse, Factory, PackageCheck, Users } from "lucide-react"

import { useControlTowerNetwork, type NetworkTone } from "@/hooks/use-control-tower-network"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"

/** Fixed per-stage identity color (color-system brief, section 4) — every stage
 * keeps its own hue regardless of health; health is shown separately as a status dot. */
const STAGE_IDENTITY: Record<string, { ring: string; chip: string; icon: typeof Truck }> = {
  suppliers: { ring: "border-purple/40", chip: "bg-purple-tint text-purple", icon: Truck },
  "in-transit": { ring: "border-bright-blue/40", chip: "bg-bright-blue-tint text-bright-blue", icon: Ship },
  customs: { ring: "border-amber/40", chip: "bg-amber-tint text-amber", icon: BadgeCheck },
  warehouses: { ring: "border-secondary-blue/40", chip: "bg-secondary-blue-tint text-secondary-blue", icon: Warehouse },
  manufacturing: { ring: "border-orange/40", chip: "bg-orange-tint text-orange", icon: Factory },
  delivered: { ring: "border-indigo/40", chip: "bg-indigo-tint text-indigo", icon: PackageCheck },
}

/** Health-status dot color — the real, computed signal (delayed/at-risk/healthy) overlaid on each stage's fixed identity chip. */
const HEALTH_DOT: Record<NetworkTone, string> = {
  success: "bg-emerald",
  warning: "bg-amber",
  danger: "bg-crimson",
  neutral: "bg-bright-blue",
}

/** Connecting-line color follows the health of the stage it flows into. */
const LINE_COLOR: Record<NetworkTone, string> = {
  success: "text-emerald",
  warning: "text-amber",
  danger: "text-crimson",
  neutral: "text-bright-blue",
}

/**
 * The Control Tower's flagship flow visualization: real, clickable stage
 * counts from suppliers through to delivery, each with its own enterprise
 * identity color plus a live health-status dot. "Customers" is appended as a
 * structural terminal label only — there's no Customer entity in the schema
 * (Shipment.customerName is free text), so it never carries a fabricated count.
 */
export function SupplyChainNetwork() {
  const { data } = useControlTowerNetwork()

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-1 overflow-x-auto pb-2 lg:flex-row lg:items-center lg:gap-0">
        {data.stages.map((stage, i) => {
          const identity = STAGE_IDENTITY[stage.id] ?? STAGE_IDENTITY.suppliers
          const Icon = identity.icon
          const lineColor = LINE_COLOR[stage.tone]
          return (
            <div key={stage.id} className="flex items-center gap-1 lg:flex-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Link
                      href={stage.href}
                      className={`group flex min-w-[9.5rem] flex-1 flex-col gap-1.5 rounded-xl border bg-card p-3 shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] ${identity.ring}`}
                    />
                  }
                >
                  <div className="flex items-center justify-between">
                    <span className={`flex size-7 items-center justify-center rounded-lg ${identity.chip}`}>
                      <Icon className="size-4" strokeWidth={2} />
                    </span>
                    <span className={`size-1.5 rounded-full ${HEALTH_DOT[stage.tone]}`} />
                  </div>
                  <p className="text-lg leading-tight font-bold tabular-nums text-ink">{stage.count}</p>
                  <p className="text-xs font-medium text-ink-muted">{stage.label}</p>
                </TooltipTrigger>
                <TooltipContent>{stage.detail}</TooltipContent>
              </Tooltip>

              {i < data.stages.length - 1 && (
                <div className={`hidden shrink-0 items-center px-1 lg:flex ${lineColor}`}>
                  <span className="h-px w-6 animate-[dash-flow_1.6s_linear_infinite] bg-[repeating-linear-gradient(90deg,currentColor_0_6px,transparent_6px_10px)]" />
                  <ChevronRight className="size-3.5" />
                </div>
              )}
            </div>
          )
        })}

        <div className="hidden shrink-0 items-center px-1 text-emerald lg:flex">
          <span className="h-px w-6 bg-[repeating-linear-gradient(90deg,currentColor_0_6px,transparent_6px_10px)]" />
          <ChevronRight className="size-3.5" />
        </div>

        <div className="flex min-w-[9.5rem] flex-1 flex-col gap-1.5 rounded-xl border border-emerald/40 bg-card p-3 shadow-[var(--shadow-sm)]">
          <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-tint text-emerald">
            <Users className="size-4" strokeWidth={2} />
          </span>
          <p className="text-xs font-medium text-ink-muted">Customers</p>
        </div>
      </div>
    </TooltipProvider>
  )
}
