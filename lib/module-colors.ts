/**
 * Each major module's visual identity color (color-system brief, sections 7
 * & 14) — applied through icons, accent borders, charts and badges, never as
 * a full page-background wash. Single source of truth so the sidebar, page
 * headers and KPI accents all agree on which color belongs to which module.
 *
 * Class names are written out in full (not built via template literals) so
 * Tailwind's static source scanner can actually find and generate them —
 * a dynamically-interpolated `text-${token}` string never appears as literal
 * text in any file and would silently produce no CSS.
 */
export type ModuleColorKey =
  | "procurement"
  | "suppliers"
  | "logistics"
  | "warehouses"
  | "inventory"
  | "manufacturing"
  | "maintenance"
  | "quality"
  | "finance"
  | "risk"
  | "ai"
  | "customs"
  | "controlTower"

export interface ModuleColor {
  hex: string
  text: string
  bg: string
  bgTint: string
  border: string
}

export const MODULE_COLORS: Record<ModuleColorKey, ModuleColor> = {
  controlTower: { hex: "#2563EB", text: "text-secondary-blue", bg: "bg-secondary-blue", bgTint: "bg-secondary-blue-tint", border: "border-secondary-blue" },
  procurement: { hex: "#7C3AED", text: "text-purple", bg: "bg-purple", bgTint: "bg-purple-tint", border: "border-purple" },
  suppliers: { hex: "#3B82F6", text: "text-bright-blue", bg: "bg-bright-blue", bgTint: "bg-bright-blue-tint", border: "border-bright-blue" },
  logistics: { hex: "#0891B2", text: "text-accent-teal", bg: "bg-accent-teal", bgTint: "bg-accent-teal-tint", border: "border-accent-teal" },
  warehouses: { hex: "#2563EB", text: "text-secondary-blue", bg: "bg-secondary-blue", bgTint: "bg-secondary-blue-tint", border: "border-secondary-blue" },
  inventory: { hex: "#059669", text: "text-emerald", bg: "bg-emerald", bgTint: "bg-emerald-tint", border: "border-emerald" },
  manufacturing: { hex: "#EA580C", text: "text-orange", bg: "bg-orange", bgTint: "bg-orange-tint", border: "border-orange" },
  maintenance: { hex: "#9F1239", text: "text-maroon", bg: "bg-maroon", bgTint: "bg-maroon-tint", border: "border-maroon" },
  quality: { hex: "#4F46E5", text: "text-indigo", bg: "bg-indigo", bgTint: "bg-indigo-tint", border: "border-indigo" },
  finance: { hex: "#16A34A", text: "text-green", bg: "bg-green", bgTint: "bg-green-tint", border: "border-green" },
  risk: { hex: "#DC2626", text: "text-crimson", bg: "bg-crimson", bgTint: "bg-crimson-tint", border: "border-crimson" },
  ai: { hex: "#9333EA", text: "text-violet", bg: "bg-violet", bgTint: "bg-violet-tint", border: "border-violet" },
  customs: { hex: "#D97706", text: "text-amber", bg: "bg-amber", bgTint: "bg-amber-tint", border: "border-amber" },
}
