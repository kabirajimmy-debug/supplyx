import { anthropic } from "@ai-sdk/anthropic"
import { tool, type ToolSet } from "ai"
import { z } from "zod"
import { aiProvider } from "@/lib/ai/client"
import { researchWeb } from "@/lib/ai/web-research"
import type { TenantDb } from "@/lib/tenant-db"
import type { OrgWithPlan } from "@/lib/entitlements"
import { hasEntitlement } from "@/lib/entitlements"
import { TOOL_GROUP_MODULES, type AgentDefinition, type ToolGroupKey } from "@/lib/ai/agent-registry"
import { buildSupplierAgentTools } from "@/lib/ai/agents/supplier-agent"
import { buildProcurementAgentTools } from "@/lib/ai/agents/procurement-agent"
import { buildInventoryAgentTools } from "@/lib/ai/agents/inventory-agent"
import { buildLogisticsAgentTools } from "@/lib/ai/agents/logistics-agent"
import { buildTradeAgentTools } from "@/lib/ai/agents/trade-agent"
import { buildKnowledgeAgentTools } from "@/lib/ai/agents/knowledge-agent"
import { buildDiscoveryAgentTools, type DiscoveryRunContext } from "@/lib/ai/agents/discovery-agent"
import { buildRiskAgentTools } from "@/lib/ai/agents/risk-agent"
import { buildMaintenanceAgentTools } from "@/lib/ai/agents/maintenance-agent"
import { buildSustainabilityAgentTools } from "@/lib/ai/agents/sustainability-agent"
import { buildFinanceAgentTools } from "@/lib/ai/agents/finance-agent"
import { buildCustomsAgentTools } from "@/lib/ai/agents/customs-agent"
import { buildPriceAnalysisTools } from "@/lib/ai/agents/price-analysis-agent"
import { buildActionRequestTools } from "@/lib/ai/agents/action-request-tools"

export interface AgentToolContext {
  orgId: string
  org: OrgWithPlan
  db: TenantDb
  assignmentId: string | null
  requestedById: string | null
  discovery: DiscoveryRunContext
}

/**
 * Anthropic runs web search as a server tool alongside the agent's other
 * tools. Gemini can't mix Google Search grounding with function tools in one
 * request, so there web_search is an ordinary tool that makes its own
 * grounded research call.
 */
function webSearchTool() {
  if (aiProvider() !== "gemini") return anthropic.tools.webSearch_20250305({ maxUses: 5 })
  return tool({
    description: "Searches the web with Google Search and returns a written answer plus the pages it came from. Ask one specific question per call; use sparingly.",
    inputSchema: z.object({ query: z.string().min(3).describe("A specific question or search query") }),
    execute: async ({ query }) => {
      const { text, sources } = await researchWeb(query)
      return { answer: text, results: sources }
    },
  })
}

/** The chat surface's propose* tools render inline confirm cards; agents use request* tools (approval queue) instead. */
function withoutProposals(tools: ToolSet): ToolSet {
  return Object.fromEntries(Object.entries(tools).filter(([name]) => !name.startsWith("propose")))
}

function isGroupEntitled(org: OrgWithPlan, group: ToolGroupKey) {
  const moduleKey = TOOL_GROUP_MODULES[group]
  if (!moduleKey || !org.subscriptionPlan) return true // no plan assigned = no module gating, same rule as requireAiEntitlement()
  return hasEntitlement(org, moduleKey)
}

/**
 * The controlled tool registry: an agent gets exactly the tool groups its
 * registry definition lists, minus any group whose module the org's plan
 * doesn't include. Every tool is a closure over the server-verified orgId
 * (via tenantDb or an orgId-scoped service) — the model can never choose
 * which tenant it reads, and there is no raw-SQL tool.
 */
export function buildAgentTools(agent: AgentDefinition, ctx: AgentToolContext) {
  const groups = new Set(agent.toolGroups.filter((g) => isGroupEntitled(ctx.org, g)))
  const withheld = agent.toolGroups.filter((g) => !groups.has(g))
  const { db, orgId } = ctx

  const tools: ToolSet = {
    ...(groups.has("web_research") ? { web_search: webSearchTool() } : {}),
    ...(groups.has("supplier_intel") ? buildDiscoveryAgentTools(db, ctx.discovery) : {}),
    ...(groups.has("suppliers") ? buildSupplierAgentTools(db) : {}),
    ...(groups.has("procurement") ? withoutProposals(buildProcurementAgentTools(db)) : {}),
    ...(groups.has("price_analysis") ? buildPriceAnalysisTools(db) : {}),
    ...(groups.has("logistics") ? withoutProposals(buildLogisticsAgentTools(db)) : {}),
    ...(groups.has("inventory") ? buildInventoryAgentTools(db) : {}),
    ...(groups.has("trade") ? withoutProposals(buildTradeAgentTools(orgId, db)) : {}),
    ...(groups.has("customs") ? buildCustomsAgentTools(orgId, db) : {}),
    ...(groups.has("risk") ? buildRiskAgentTools(orgId, db) : {}),
    ...(groups.has("maintenance") ? buildMaintenanceAgentTools(orgId, db) : {}),
    ...(groups.has("sustainability") ? buildSustainabilityAgentTools(db) : {}),
    ...(groups.has("finance") ? buildFinanceAgentTools(db) : {}),
    ...(groups.has("knowledge") ? buildKnowledgeAgentTools(orgId) : {}),
    ...buildActionRequestTools({ orgId, assignmentId: ctx.assignmentId, agentKey: agent.key, requestedById: ctx.requestedById }, groups),
  }

  return { tools, withheldGroups: withheld }
}

/** Tool names per agent, for the Command Centre's agent profile — built against a no-op context, never executed. */
export function describeAgentToolNames(agent: AgentDefinition, org: OrgWithPlan): { tools: string[]; withheldGroups: ToolGroupKey[] } {
  const { tools, withheldGroups } = buildAgentTools(agent, {
    orgId: org.id,
    org,
    db: null as unknown as TenantDb,
    assignmentId: null,
    requestedById: null,
    discovery: { orgId: org.id, assignmentId: null, touchedIntelIds: new Set() },
  })
  return { tools: Object.keys(tools), withheldGroups }
}
