import type { ModuleKey } from "@/lib/modules"

/**
 * The SupplyX AI Agent Workforce — every agent is defined here, in code, so
 * its role, capabilities and honest limitations are reviewable and
 * versioned. This file is plain data (safe to import client-side); the
 * tools each agent actually gets are assembled server-side in
 * lib/ai/agent-tools.ts from the `toolGroups` keys below.
 */

export const AGENT_KEYS = [
  "supplier_discovery",
  "procurement",
  "logistics",
  "inventory",
  "trade_customs",
  "risk",
  "manufacturing_maintenance",
  "sustainable_sourcing",
  "finance",
  "reporting",
] as const

export type AgentKey = (typeof AGENT_KEYS)[number]

export function isAgentKey(value: string): value is AgentKey {
  return (AGENT_KEYS as readonly string[]).includes(value)
}

export type ToolGroupKey =
  | "web_research"
  | "supplier_intel"
  | "suppliers"
  | "procurement"
  | "price_analysis"
  | "logistics"
  | "inventory"
  | "trade"
  | "customs"
  | "risk"
  | "maintenance"
  | "sustainability"
  | "finance"
  | "knowledge"
  | "actions_procurement"
  | "actions_logistics"
  | "actions_suppliers"
  | "actions_sustainability"

/** Which plan module a tool group's data belongs to — a group is withheld from every agent when the org isn't entitled to that module. */
export const TOOL_GROUP_MODULES: Partial<Record<ToolGroupKey, ModuleKey>> = {
  suppliers: "suppliers",
  supplier_intel: "suppliers",
  procurement: "procurement",
  price_analysis: "procurement",
  logistics: "logistics",
  inventory: "inventory",
  customs: "customs",
  risk: "risk",
  maintenance: "maintenance",
  sustainability: "sustainability",
  finance: "finance",
  knowledge: "documents",
  actions_procurement: "procurement",
  actions_logistics: "logistics",
  actions_suppliers: "suppliers",
  actions_sustainability: "sustainability",
}

export interface AgentDefinition {
  key: AgentKey
  letter: string
  name: string
  role: string
  description: string
  color: string // Tailwind text color class
  toolGroups: ToolGroupKey[]
  capabilities: string[]
  limitations: string[]
  defaultReportType: AgentReportType
  exampleAssignment: string
}

export const AGENT_REPORT_TYPES = [
  "daily_operational",
  "weekly_intelligence",
  "supplier_discovery",
  "global_sourcing",
  "procurement_analysis",
  "shipment_exception",
  "inventory_risk",
  "sustainable_sourcing",
  "supply_chain_risk",
  "management_decision",
] as const

export type AgentReportType = (typeof AGENT_REPORT_TYPES)[number]

export const AGENT_REPORT_TYPE_LABELS: Record<AgentReportType, string> = {
  daily_operational: "Daily operational report",
  weekly_intelligence: "Weekly intelligence report",
  supplier_discovery: "Supplier discovery report",
  global_sourcing: "Global sourcing report",
  procurement_analysis: "Procurement analysis report",
  shipment_exception: "Shipment exception report",
  inventory_risk: "Inventory risk report",
  sustainable_sourcing: "Sustainable sourcing report",
  supply_chain_risk: "Supply-chain risk report",
  management_decision: "Management decision report",
}

export const AGENTS: AgentDefinition[] = [
  {
    key: "supplier_discovery",
    letter: "A",
    name: "Global Supplier Discovery & Sourcing Agent",
    role: "Finds, maps and evaluates suppliers worldwide",
    description:
      "Searches the public web for manufacturers, distributors, wholesalers and service providers by product, material, country and capability; records each one with its source links on the Global Sourcing Map; compares them against your existing suppliers and recommends sourcing strategies.",
    color: "text-violet",
    toolGroups: ["web_research", "supplier_intel", "suppliers", "procurement", "knowledge", "actions_suppliers", "actions_procurement"],
    capabilities: [
      "Searches Google Maps / OpenStreetMap business listings — exact locations, no AI cost",
      "Live web research with cited sources to fill gaps",
      "Records discovered suppliers on the Global Sourcing Map",
      "Geocodes stated addresses (falls back to an approximate country location)",
      "Compares candidates with your existing supplier base and scores",
      "Drafts supplier enquiries and requests approval to add a supplier",
    ],
    limitations: [
      "Never invents suppliers, prices, certifications or locations — anything not stated by a cited source is listed as missing",
      "Certifications are 'as claimed by the source'; only a person in your org can mark a supplier verified",
      "No paid B2B supplier database is connected — coverage is limited to map listings and what's publicly published online",
    ],
    defaultReportType: "supplier_discovery",
    exampleAssignment:
      "Find five manufacturers of industrial electric motors in China, compare their capabilities, identify their locations, evaluate their credibility and recommend the three strongest sourcing options for our company.",
  },
  {
    key: "procurement",
    letter: "B",
    name: "Procurement Intelligence Agent",
    role: "Analyses requirements, quotations and spend",
    description:
      "Reviews requisitions, RFQs, quotations and purchase orders; compares landed costs across quotes; detects unit-price anomalies across your PO history; and recommends suppliers and purchasing actions.",
    color: "text-bright-blue",
    toolGroups: ["procurement", "price_analysis", "suppliers", "knowledge", "actions_procurement"],
    capabilities: [
      "Delayed PO detection",
      "Landed-cost quote comparison per RFQ",
      "Unit-price anomaly detection across PO history",
      "Spend by category",
      "Requests approval to raise a requisition",
    ],
    limitations: ["Never issues a purchase order itself — POs are always created by a person"],
    defaultReportType: "procurement_analysis",
    exampleAssignment: "Review our last 6 months of purchase orders for unusual unit prices and tell me which suppliers we're overpaying.",
  },
  {
    key: "logistics",
    letter: "C",
    name: "Logistics & Transport Agent",
    role: "Monitors shipments, delays and freight costs",
    description:
      "Monitors shipments in transit, at-risk ETAs and recorded freight costs by mode and carrier; recommends corrective actions and alternative carriers from your carrier base.",
    color: "text-accent-teal",
    toolGroups: ["logistics", "finance", "knowledge", "actions_logistics"],
    capabilities: ["At-risk and delayed shipment detection", "Freight cost analysis by mode and carrier", "Requests approval to advance a shipment milestone"],
    limitations: ["No live carrier tracking or freight-rate feed is connected — uses the shipment data recorded in SupplyX"],
    defaultReportType: "shipment_exception",
    exampleAssignment: "Which shipments are at risk of missing their ETA this month, and what should we do about each?",
  },
  {
    key: "inventory",
    letter: "D",
    name: "Inventory Intelligence Agent",
    role: "Watches stock levels and demand",
    description: "Monitors stock positions against reorder points, forecasts demand from real issue history, and flags stockouts and replenishment needs.",
    color: "text-emerald",
    toolGroups: ["inventory", "procurement", "actions_procurement"],
    capabilities: ["Upcoming stockout detection", "Linear-trend demand forecasting from real issue history", "Requests approval to raise a replenishment requisition"],
    limitations: ["Forecasts are a simple trend over recorded history — not seasonality-aware"],
    defaultReportType: "inventory_risk",
    exampleAssignment: "Which products will stock out in the next 30 days and how much should we reorder?",
  },
  {
    key: "trade_customs",
    letter: "E",
    name: "International Trade & Customs Agent",
    role: "HS codes, customs and cross-border trade",
    description:
      "Looks up HS/HTS classifications from the official USITC tariff schedule, reviews your customs declarations and HS code library, and finds Trading Community partners and opportunities.",
    color: "text-amber",
    toolGroups: ["trade", "customs", "web_research", "knowledge"],
    capabilities: ["Official USITC HTS code lookup", "Customs declaration status review", "Trading Community partner and RFQ discovery", "Web research on trade regulations (cited)"],
    limitations: ["US HTS duty rates are reference only — destination-country rates must come from that country's tariff", "Not a licensed customs broker; regulatory findings need confirmation"],
    defaultReportType: "management_decision",
    exampleAssignment: "What's the HS code for brushless DC motors and which of our customs declarations are still pending clearance?",
  },
  {
    key: "risk",
    letter: "F",
    name: "Supply Chain Risk Intelligence Agent",
    role: "Monitors disruption and dependency risk",
    description:
      "Combines your live risk register (supplier performance, delayed shipments, stockouts, expiring certifications) with supplier/country concentration analysis and cited web research on geopolitical, weather and transport disruptions.",
    color: "text-danger",
    toolGroups: ["risk", "suppliers", "web_research", "knowledge"],
    capabilities: ["Live risk register", "Spend concentration by supplier and country", "Cited web research on disruption news"],
    limitations: ["No commodity-price, FX or weather data feed is connected — external risk comes only from cited web sources"],
    defaultReportType: "supply_chain_risk",
    exampleAssignment: "Where are we most dependent on a single supplier or country, and is there any current disruption news affecting them?",
  },
  {
    key: "manufacturing_maintenance",
    letter: "G",
    name: "Manufacturing & Maintenance Agent",
    role: "Production, materials and machine uptime",
    description: "Monitors production orders, material availability, urgent work orders, equipment alerts and upcoming preventive maintenance.",
    color: "text-orange",
    toolGroups: ["maintenance", "inventory"],
    capabilities: ["Production order status review", "Urgent work order and equipment alert review", "Upcoming preventive maintenance"],
    limitations: ["No machine telemetry/IoT feed is connected — uses work orders and equipment records"],
    defaultReportType: "daily_operational",
    exampleAssignment: "What's blocking production this week — late orders, missing materials or equipment down?",
  },
  {
    key: "sustainable_sourcing",
    letter: "H",
    name: "Sustainable Sourcing Agent",
    role: "ESG performance of your supply base",
    description:
      "Reviews the ESG data your suppliers have actually submitted (or published on the platform), identifies coverage gaps, and requests approval to send sustainability questionnaires to suppliers who haven't reported.",
    color: "text-emerald",
    toolGroups: ["sustainability", "suppliers", "web_research", "actions_sustainability"],
    capabilities: ["ESG data coverage across suppliers", "Self-declared vs third-party-verified breakdown", "Requests approval to send ESG questionnaires"],
    limitations: ["No emissions calculation engine — reports only what suppliers submitted"],
    defaultReportType: "sustainable_sourcing",
    exampleAssignment: "Which of our active suppliers have no sustainability data on record, and which have third-party verification?",
  },
  {
    key: "finance",
    letter: "I",
    name: "Supply Chain Finance Agent",
    role: "Spend, freight cost and payment exposure",
    description: "Analyses procurement spend, freight expenditure, open supplier invoice exposure and overdue payables.",
    color: "text-green",
    toolGroups: ["finance", "procurement"],
    capabilities: ["Spend by supplier and category", "Freight cost totals", "Open and overdue supplier invoice exposure"],
    limitations: ["Amounts are summed per currency — no FX conversion is applied"],
    defaultReportType: "management_decision",
    exampleAssignment: "How much do we owe suppliers right now, what's overdue, and where did our freight spend go this quarter?",
  },
  {
    key: "reporting",
    letter: "J",
    name: "Supply Chain Reporting Agent",
    role: "Consolidates findings for management",
    description: "Consults the other agents and consolidates their findings into management reports, operational summaries and exception lists.",
    color: "text-secondary-blue",
    toolGroups: ["risk", "procurement", "logistics", "inventory", "finance", "maintenance", "suppliers", "knowledge"],
    capabilities: ["Consults any other active agent", "Daily operational and weekly intelligence reports", "Management decision summaries"],
    limitations: ["Only as complete as the data recorded in SupplyX"],
    defaultReportType: "weekly_intelligence",
    exampleAssignment: "Prepare this week's supply chain intelligence report for management.",
  },
]

export const AGENTS_BY_KEY: Record<AgentKey, AgentDefinition> = Object.fromEntries(AGENTS.map((a) => [a.key, a])) as Record<AgentKey, AgentDefinition>
