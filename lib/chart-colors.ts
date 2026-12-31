/**
 * The single canonical chart palette (color-system brief, section 11).
 * Every recharts series in the app pulls from this array/map instead of
 * hardcoding its own hex values — keeps every chart visually consistent.
 */
export const CHART_PALETTE = [
  "#2563EB", // Royal Blue
  "#0891B2", // Teal
  "#059669", // Emerald
  "#7C3AED", // Purple
  "#EA580C", // Orange
  "#DC2626", // Crimson
  "#D97706", // Amber
] as const

export const CHART_COLOR = {
  blue: "#2563EB",
  teal: "#0891B2",
  emerald: "#059669",
  purple: "#7C3AED",
  orange: "#EA580C",
  crimson: "#DC2626",
  amber: "#D97706",
} as const

/** Cycles through the palette for an arbitrary-length categorical series. */
export function chartColor(index: number): string {
  return CHART_PALETTE[index % CHART_PALETTE.length]
}
