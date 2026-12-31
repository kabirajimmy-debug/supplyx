/**
 * The canonical list of gatable modules — what a SubscriptionPlan's `modules`
 * array and an Organization's `moduleOverrides` JSON key into (see
 * lib/entitlements.ts). Control Tower (the home dashboard) and Administration
 * are deliberately not in this list: every org with any access at all keeps
 * its home dashboard and org settings regardless of plan.
 */
export const MODULE_KEYS = [
  "procurement",
  "suppliers",
  "products",
  "inventory",
  "warehouses",
  "manufacturing",
  "maintenance",
  "quality",
  "logistics",
  "customs",
  "documents",
  "finance",
  "risk",
  "contracts",
  "reports",
  "advisor",
  "tradingCommunity",
  "sustainability",
] as const

export type ModuleKey = (typeof MODULE_KEYS)[number]

export const MODULE_LABELS: Record<ModuleKey, string> = {
  procurement: "Procurement",
  suppliers: "Suppliers",
  products: "Products",
  inventory: "Inventory",
  warehouses: "Warehouses",
  manufacturing: "Manufacturing",
  maintenance: "Maintenance",
  quality: "Quality",
  logistics: "Logistics",
  customs: "Customs",
  documents: "Documents",
  finance: "Finance",
  risk: "Risk",
  contracts: "Contracts",
  reports: "Reports",
  advisor: "AI Advisor",
  tradingCommunity: "Trading Community",
  sustainability: "Sustainability",
}

export function isModuleKey(value: string): value is ModuleKey {
  return (MODULE_KEYS as readonly string[]).includes(value)
}

/**
 * Route-prefix -> module key, most specific first (checked in order — the
 * logistics/customs sub-paths must be matched before the generic
 * /dashboard/logistics prefix they nest under). Used by
 * app/dashboard/layout.tsx to gate a request before rendering its
 * Suspense-wrapped children — see proxy.ts's x-pathname header for why the
 * check has to happen there rather than in a nested layout/page.
 */
const MODULE_PATH_TABLE: { prefix: string; moduleKey: ModuleKey }[] = [
  { prefix: "/dashboard/logistics/customs", moduleKey: "customs" },
  { prefix: "/dashboard/logistics/hs-codes", moduleKey: "customs" },
  { prefix: "/dashboard/logistics/permits", moduleKey: "customs" },
  { prefix: "/dashboard/logistics", moduleKey: "logistics" },
  { prefix: "/dashboard/procurement", moduleKey: "procurement" },
  { prefix: "/dashboard/suppliers", moduleKey: "suppliers" },
  { prefix: "/dashboard/products", moduleKey: "products" },
  { prefix: "/dashboard/inventory", moduleKey: "inventory" },
  { prefix: "/dashboard/warehouses", moduleKey: "warehouses" },
  { prefix: "/dashboard/manufacturing", moduleKey: "manufacturing" },
  { prefix: "/dashboard/maintenance", moduleKey: "maintenance" },
  { prefix: "/dashboard/quality", moduleKey: "quality" },
  { prefix: "/dashboard/documents", moduleKey: "documents" },
  { prefix: "/dashboard/finance", moduleKey: "finance" },
  { prefix: "/dashboard/risk", moduleKey: "risk" },
  { prefix: "/dashboard/contracts", moduleKey: "contracts" },
  { prefix: "/dashboard/reports", moduleKey: "reports" },
  { prefix: "/dashboard/advisor", moduleKey: "advisor" },
  { prefix: "/dashboard/agents", moduleKey: "advisor" },
  { prefix: "/dashboard/trading-community", moduleKey: "tradingCommunity" },
  { prefix: "/dashboard/sustainability", moduleKey: "sustainability" },
]

export function moduleKeyForPath(pathname: string): ModuleKey | null {
  for (const { prefix, moduleKey } of MODULE_PATH_TABLE) {
    if (pathname.startsWith(prefix)) return moduleKey
  }
  return null
}
