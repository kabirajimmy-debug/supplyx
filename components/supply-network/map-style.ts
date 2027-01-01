/** Shared colors for the supply chain map and its legend (kept in one place so they always match). */
export const TIER_COLORS: Record<number, string> = {
  1: "#3F2A78", // darkest purple: direct suppliers matter most
  2: "#6B4FA8",
  3: "#9A84C9",
  4: "#C3B6E2", // tier 4 and deeper
}
export const NODE_COLORS = {
  site: "#0C7C8C",
  warehouse: "#2C5EA8",
  customer: "#B5651D",
}
export const LANE_COLORS = { normal: "#5B6472", delayed: "#C53030" }

export type LayerKey = "suppliers" | "sites" | "warehouses" | "customers" | "subTier" | "lanes"
export const LAYER_LABELS: Record<LayerKey, string> = {
  suppliers: "Suppliers",
  sites: "Supplier sites",
  warehouses: "Warehouses",
  customers: "Customers",
  subTier: "Sub-tier links",
  lanes: "Trade lanes",
}
