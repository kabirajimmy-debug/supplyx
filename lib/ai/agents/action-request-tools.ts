import { tool } from "ai"
import { z } from "zod"
import { requisitionSchema, rfqSchema } from "@/lib/validations/procurement"
import { createAgentActionRequest, type AgentActionType } from "@/lib/ai/agent-actions"
import type { ToolGroupKey } from "@/lib/ai/agent-registry"

export interface ActionRequestContext {
  orgId: string
  assignmentId: string | null
  agentKey: string
  requestedById: string | null
}

const meta = {
  title: z.string().min(3).describe("One-line description a manager will see on the approval card"),
  rationale: z.string().describe("Why you're recommending this, citing the evidence"),
}

/**
 * request* tools — an agent's ONLY route to a consequential action. Each
 * writes a PENDING AgentActionRequest and nothing else; the agent must tell
 * the user it is awaiting approval, never that it happened.
 */
function requestTool(ctx: ActionRequestContext, type: AgentActionType, description: string, payloadSchema: z.ZodType) {
  const inputSchema = z.object({ ...meta, payload: payloadSchema })
  return tool({
    description: `${description} This does NOT perform the action — it submits it for human approval in the Command Centre.`,
    inputSchema,
    execute: async ({ title, rationale, payload }) => {
      const result = await createAgentActionRequest({ ...ctx, type, title, rationale, payload })
      if (!result.ok) return { submitted: false, error: result.error }
      return { submitted: true, requestId: result.request.id, status: "PENDING_HUMAN_APPROVAL" }
    },
  })
}

export function buildActionRequestTools(ctx: ActionRequestContext, groups: Set<ToolGroupKey>) {
  return {
    ...(groups.has("actions_procurement")
      ? {
          requestCreateRequisition: requestTool(ctx, "createRequisition", "Requests approval to raise a purchase requisition.", requisitionSchema),
          requestCreateRfq: requestTool(
            ctx,
            "createRfq",
            "Requests approval to create an RFQ and email it to suppliers. supplierIds must be ids of the org's OWN suppliers (from searchMySuppliers) — add a discovered supplier first if needed.",
            rfqSchema
          ),
        }
      : {}),
    ...(groups.has("actions_logistics")
      ? { requestAdvanceShipment: requestTool(ctx, "advanceShipment", "Requests approval to advance a shipment to its next milestone.", z.object({ shipmentId: z.string() })) }
      : {}),
    ...(groups.has("actions_suppliers")
      ? {
          requestAddDiscoveredSupplier: requestTool(
            ctx,
            "addSupplierFromIntel",
            "Requests approval to add a discovered supplier (by its Supplier Intelligence record id) to the org's own supplier records, at APPLICATION status.",
            z.object({ intelId: z.string() })
          ),
        }
      : {}),
    ...(groups.has("actions_sustainability")
      ? {
          requestSendSustainabilityQuestionnaire: requestTool(
            ctx,
            "sendSustainabilityRequest",
            "Requests approval to email one of the org's own (non-platform) suppliers an ESG data questionnaire.",
            z.object({ supplierId: z.string() })
          ),
        }
      : {}),
  }
}
