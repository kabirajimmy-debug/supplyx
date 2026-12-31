import type { Movement } from "@/hooks/use-logistics-movements"

/** Route colours, chosen to read on the dark basemap. Each state is also named in the legend and the popup — never colour alone. */
export const MOVEMENT_COLORS = {
  onSchedule: "#34D399",
  delayed: "#F87171",
  customs: "#FBBF24",
  planned: "#94A3B8",
  delivered: "#60A5FA",
} as const

export function movementColorKey(m: Pick<Movement, "delayed" | "state">): keyof typeof MOVEMENT_COLORS {
  if (m.delayed) return "delayed"
  if (m.state === "delivered") return "delivered"
  if (m.state === "planned") return "planned"
  if (m.state === "customs") return "customs"
  return "onSchedule"
}

export const MOVEMENT_STATE_LABELS: Record<keyof typeof MOVEMENT_COLORS, string> = {
  onSchedule: "Moving, on schedule",
  delayed: "Past ETA",
  customs: "At port / customs",
  planned: "Planned, not departed",
  delivered: "Delivered (last 30 days)",
}
