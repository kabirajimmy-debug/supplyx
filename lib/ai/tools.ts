import { tenantDb } from "@/lib/tenant-db"
import { buildSupplierAgentTools } from "@/lib/ai/agents/supplier-agent"
import { buildProcurementAgentTools } from "@/lib/ai/agents/procurement-agent"
import { buildInventoryAgentTools } from "@/lib/ai/agents/inventory-agent"
import { buildLogisticsAgentTools } from "@/lib/ai/agents/logistics-agent"
import { buildTradeAgentTools } from "@/lib/ai/agents/trade-agent"
import { buildKnowledgeAgentTools } from "@/lib/ai/agents/knowledge-agent"

/**
 * Every tool exposed to SupplyX AI's chat orchestrator, aggregated from
 * named specialist agent modules under lib/ai/agents/*.ts. Every tool is a
 * closure over a single, server-verified `orgId` — the model is never given
 * an orgId parameter to set, so there is no prompt-injection path to
 * another tenant's data. Private-data reads go through tenantDb(), the same
 * isolation layer every API route uses; cross-tenant Trading Community
 * reads (trade-agent.ts) go through lib/community-db.ts's visibility-
 * enforcing helpers instead — never raw prisma.
 *
 * The full merged set is exposed to the model on every turn rather than
 * pre-filtered by a detected intent: at this tool count (~15), the model's
 * own tool selection is simpler and more reliable than a heuristic router,
 * and a router only pays for itself once the tool count is much larger.
 *
 * The `propose*` tools are the one exception to "nothing here writes data":
 * they still write nothing themselves, but return a `{ proposal: {...} }`
 * shape the chat UI renders as a confirm/cancel card. Only a subsequent,
 * separate user click hits POST /api/v1/ai/confirm-action, which
 * independently re-validates everything against the real session — the
 * model's proposal is never trusted as-is.
 */
export function buildOrgScopedTools(orgId: string) {
  const db = tenantDb(orgId)

  return {
    ...buildSupplierAgentTools(db),
    ...buildProcurementAgentTools(db),
    ...buildInventoryAgentTools(db),
    ...buildLogisticsAgentTools(db),
    ...buildTradeAgentTools(orgId, db),
    ...buildKnowledgeAgentTools(orgId),
  }
}
