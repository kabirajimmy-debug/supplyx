import {
  LayoutDashboard,
  Share2,
  Map as MapIcon,
  AlertTriangle,
  Sparkles,
  ShoppingCart,
  Truck,
  Package,
  Boxes,
  Warehouse,
  Factory,
  Wrench,
  ShieldCheck,
  Ship,
  Container,
  Landmark,
  FileBarChart,
  FolderOpen,
  Settings,
  Building2,
  BadgeCheck,
  FileStack,
  Globe2,
  Handshake,
  Leaf,
  Bot,
  Receipt,
} from "lucide-react"

import type { ModuleKey } from "@/lib/modules"

export interface NavItem {
  label: string
  href: string
  exact?: boolean
}

export interface NavModule {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  exact?: boolean
  items?: NavItem[]
  /** Module identity color (color-system brief, section 7) — a literal Tailwind text-color
   * class so it's statically discoverable, e.g. "text-purple". Omitted = neutral sidebar text. */
  color?: string
  /** Entitlement key (lib/modules.ts) gating this module — omitted means always visible (Control Tower and Administration are never gated). */
  moduleKey?: ModuleKey
}

export interface NavGroup {
  label: string
  modules: NavModule[]
}

/**
 * Single source of truth for navigation, grouped to match the enterprise
 * information architecture (Control Tower / Source / Plan & Execute /
 * Logistics / Finance / Analytics / Administration). Desktop uses this via
 * SidebarNavigation; the mobile nav Sheet in EnterpriseHeader derives its flat list
 * from FLAT_NAV_ITEMS below rather than duplicating the tree.
 *
 * Every href here is a real, already-working route — nothing here is a
 * placeholder page. Where the brief asked for pages that don't exist yet
 * (e.g. Finance split into Costs/Invoices/Payments), the group has a single
 * child pointing at the one real page instead of fabricating empty routes.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Control Tower",
    modules: [
      { label: "Executive Dashboard", href: "/dashboard", icon: LayoutDashboard, exact: true, color: "text-bright-blue" },
      { label: "Supply Chain Network", href: "/dashboard#network", icon: Share2, color: "text-bright-blue" },
      { label: "Supply Chain Map", href: "/dashboard/supply-network", icon: MapIcon, color: "text-bright-blue" },
      { label: "Alerts & Exceptions", href: "/dashboard#attention", icon: AlertTriangle, color: "text-amber" },
      { label: "SupplyX AI", href: "/dashboard/advisor", icon: Sparkles, color: "text-violet", moduleKey: "advisor" },
      {
        label: "AI Agents",
        href: "/dashboard/agents",
        icon: Bot,
        color: "text-violet",
        moduleKey: "advisor",
        items: [
          { label: "Command Centre", href: "/dashboard/agents", exact: true },
          { label: "Assignments", href: "/dashboard/agents/assignments" },
          { label: "Approvals", href: "/dashboard/agents/approvals" },
          { label: "Reports", href: "/dashboard/agents/reports" },
          { label: "Global Sourcing Map", href: "/dashboard/agents/sourcing-map" },
          { label: "Memory", href: "/dashboard/agents/memory" },
        ],
      },
    ],
  },
  {
    label: "Source",
    modules: [
      {
        label: "Procurement",
        href: "/dashboard/procurement",
        icon: ShoppingCart,
        color: "text-purple",
        moduleKey: "procurement",
        items: [
          { label: "Overview", href: "/dashboard/procurement", exact: true },
          { label: "Requisitions", href: "/dashboard/procurement/requisitions" },
          { label: "RFQs", href: "/dashboard/procurement/rfqs" },
          { label: "Purchase Orders", href: "/dashboard/procurement/purchase-orders" },
          { label: "Contracts", href: "/dashboard/contracts" },
          { label: "Supplier Returns", href: "/dashboard/procurement/returns" },
          { label: "Replenishment", href: "/dashboard/procurement/replenishment" },
          { label: "Spend Analysis", href: "/dashboard/procurement/spend" },
        ],
      },
      { label: "Suppliers", href: "/dashboard/suppliers", icon: Truck, color: "text-bright-blue", moduleKey: "suppliers" },
      { label: "Products", href: "/dashboard/products", icon: Package, moduleKey: "products" },
    ],
  },
  {
    label: "Plan & Execute",
    modules: [
      {
        label: "Inventory",
        href: "/dashboard/inventory",
        icon: Boxes,
        color: "text-emerald",
        moduleKey: "inventory",
        items: [
          { label: "Overview", href: "/dashboard/inventory", exact: true },
          { label: "Goods-in Inspection", href: "/dashboard/inventory/goods-in" },
          { label: "Lots & Expiry", href: "/dashboard/inventory/lots" },
          { label: "Demand Forecast", href: "/dashboard/inventory/forecast" },
          { label: "Stock Valuation", href: "/dashboard/inventory/valuation" },
        ],
      },
      { label: "Warehouses", href: "/dashboard/warehouses", icon: Warehouse, color: "text-secondary-blue", moduleKey: "warehouses" },
      {
        label: "Manufacturing",
        href: "/dashboard/manufacturing",
        icon: Factory,
        color: "text-orange",
        moduleKey: "manufacturing",
        items: [
          { label: "Overview", href: "/dashboard/manufacturing", exact: true },
          { label: "BOMs", href: "/dashboard/manufacturing/boms" },
          { label: "Routings", href: "/dashboard/manufacturing/routings" },
          { label: "Work Centers", href: "/dashboard/manufacturing/work-centers" },
          { label: "Production Orders", href: "/dashboard/manufacturing/production-orders" },
          { label: "MRP", href: "/dashboard/manufacturing/mrp" },
        ],
      },
      {
        label: "Maintenance",
        href: "/dashboard/maintenance",
        icon: Wrench,
        color: "text-maroon",
        moduleKey: "maintenance",
        items: [
          { label: "Overview", href: "/dashboard/maintenance", exact: true },
          { label: "Equipment", href: "/dashboard/maintenance/equipment" },
          { label: "Work Orders", href: "/dashboard/maintenance/work-orders" },
          { label: "Preventive Maintenance", href: "/dashboard/maintenance/plans" },
          { label: "Calendar", href: "/dashboard/maintenance/calendar" },
          { label: "Requests", href: "/dashboard/maintenance/requests" },
          { label: "Technicians", href: "/dashboard/maintenance/technicians" },
          { label: "Vendors", href: "/dashboard/maintenance/vendors" },
        ],
      },
      { label: "Quality", href: "/dashboard/quality", icon: ShieldCheck, color: "text-indigo", moduleKey: "quality" },
    ],
  },
  {
    label: "Logistics",
    modules: [
      { label: "Overview", href: "/dashboard/logistics", icon: Globe2, exact: true, color: "text-accent-teal", moduleKey: "logistics" },
      { label: "Shipments", href: "/dashboard/logistics/shipments", icon: Ship, color: "text-accent-teal", moduleKey: "logistics" },
      { label: "Carriers", href: "/dashboard/logistics/carriers", icon: Truck, color: "text-accent-teal", moduleKey: "logistics" },
      { label: "Transport Marketplace", href: "/dashboard/logistics/transport", icon: Container, color: "text-accent-teal", moduleKey: "logistics" },
      { label: "Customs Dashboard", href: "/dashboard/logistics/customs", icon: BadgeCheck, exact: true, color: "text-amber", moduleKey: "customs" },
      { label: "Customs Declarations", href: "/dashboard/logistics/customs/declarations", icon: FileStack, color: "text-amber", moduleKey: "customs" },
      { label: "HS Codes", href: "/dashboard/logistics/hs-codes", icon: FileBarChart, color: "text-amber", moduleKey: "customs" },
      { label: "Permits & Licenses", href: "/dashboard/logistics/permits", icon: ShieldCheck, color: "text-amber", moduleKey: "customs" },
      { label: "Documents", href: "/dashboard/documents", icon: FolderOpen, moduleKey: "documents" },
    ],
  },
  {
    label: "Trading Community",
    modules: [
      {
        label: "Trading Community",
        href: "/dashboard/trading-community",
        icon: Handshake,
        exact: true,
        color: "text-violet",
        moduleKey: "tradingCommunity",
        items: [
          { label: "Overview", href: "/dashboard/trading-community", exact: true },
          { label: "Discover Companies", href: "/dashboard/trading-community/directory" },
          { label: "My Trading Profile", href: "/dashboard/trading-community/profile" },
          { label: "Product Marketplace", href: "/dashboard/trading-community/marketplace" },
          { label: "My Listings", href: "/dashboard/trading-community/listings" },
          { label: "Community RFQs", href: "/dashboard/trading-community/rfqs" },
          { label: "My Quotations", href: "/dashboard/trading-community/quotations" },
          { label: "Trade Rooms", href: "/dashboard/trading-community/trades" },
        ],
      },
    ],
  },
  {
    label: "Sustainability",
    modules: [
      {
        label: "Sustainability",
        href: "/dashboard/sustainability/profile",
        icon: Leaf,
        color: "text-emerald",
        moduleKey: "sustainability",
      },
    ],
  },
  {
    label: "Sell",
    modules: [
      {
        label: "Sales",
        href: "/dashboard/sales/orders",
        icon: Receipt,
        color: "text-green",
        items: [
          { label: "Customers", href: "/dashboard/sales/customers" },
          { label: "Sales Orders", href: "/dashboard/sales/orders" },
          { label: "Deliveries", href: "/dashboard/sales/deliveries" },
          { label: "Returns", href: "/dashboard/sales/returns" },
          { label: "Price Lists", href: "/dashboard/sales/price-lists" },
          { label: "Invoices", href: "/dashboard/sales/invoices" },
        ],
      },
    ],
  },
  {
    label: "Finance",
    modules: [
      {
        label: "Finance",
        href: "/dashboard/finance",
        icon: Landmark,
        color: "text-green",
        moduleKey: "finance",
        items: [
          { label: "Supplier Bills", href: "/dashboard/finance", exact: true },
          { label: "Receivables & Payables", href: "/dashboard/finance/ageing" },
          { label: "Statements", href: "/dashboard/finance/statements" },
          { label: "General Ledger", href: "/dashboard/finance/ledger", exact: true },
          { label: "Journals", href: "/dashboard/finance/ledger/journals" },
        ],
      },
    ],
  },
  {
    label: "Analytics",
    modules: [{ label: "Reports", href: "/dashboard/reports", icon: FileBarChart, color: "text-secondary-blue", moduleKey: "reports" }],
  },
  {
    label: "Administration",
    modules: [
      {
        label: "Administration",
        href: "/dashboard/admin/users",
        icon: Settings,
        items: [
          { label: "Users", href: "/dashboard/admin/users" },
          { label: "Roles", href: "/dashboard/admin/roles" },
          { label: "Billing", href: "/dashboard/admin/billing" },
          { label: "Organization", href: "/dashboard/admin/company" },
          { label: "Tax & Currency", href: "/dashboard/admin/tax-currency" },
          { label: "Integrations", href: "/dashboard/admin/integrations" },
          { label: "API & Developers", href: "/dashboard/admin/api" },
        ],
      },
    ],
  },
]

/** Also referenced directly where a single icon per group header is useful (not currently used, kept for future group-level icons). */
export const GROUP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "Control Tower": LayoutDashboard,
  Source: ShoppingCart,
  "Plan & Execute": Boxes,
  Logistics: Ship,
  "Trading Community": Handshake,
  Sustainability: Leaf,
  Finance: Landmark,
  Analytics: FileBarChart,
  Administration: Building2,
}

/** Flat list of every top-level module (skips group headers and sub-items) — used by the mobile nav Sheet. */
export const FLAT_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.modules)

// Kept for any lingering imports expecting the old flat shape.
export const NAV_ITEMS = FLAT_NAV_ITEMS
