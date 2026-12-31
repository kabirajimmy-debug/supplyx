import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requisitionSchema, rfqSchema } from "@/lib/validations/procurement"
import { createRequisition } from "@/lib/requisitions"
import { createRfq } from "@/lib/rfqs"
import { advanceShipmentMilestone } from "@/lib/shipments"
import { sendSustainabilityRequest } from "@/lib/sustainability"
import { logAiSuggestion } from "@/lib/ai/log"
import { AGENT_ACTION_LABELS, isAgentActionType, type AgentActionType } from "@/lib/ai/agent-actions-labels"

/**
 * Every consequential thing an agent can do is listed here — and none of
 * them run when the agent asks. An agent's request-* tool only writes a
 * PENDING AgentActionRequest; a human then approves or rejects it in the
 * Command Centre, and only approval runs the executor below, which
 * re-validates the stored payload against the same Zod schema the manual
 * form uses and calls the same lib/*.ts function the manual API route
 * calls. Binding purchase orders, payments, contract acceptance and tender
 * awards are deliberately absent: agents can't even request those.
 */
export const AGENT_ACTION_SCHEMAS = {
  createRequisition: requisitionSchema,
  createRfq: rfqSchema,
  advanceShipment: z.object({ shipmentId: z.string().min(1) }),
  addSupplierFromIntel: z.object({ intelId: z.string().min(1) }),
  sendSustainabilityRequest: z.object({ supplierId: z.string().min(1) }),
} as const satisfies Record<AgentActionType, z.ZodType>

export { AGENT_ACTION_LABELS, isAgentActionType, type AgentActionType }

export class AgentActionError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export async function addSupplierFromIntel(orgId: string, userId: string, intelId: string) {
  const db = tenantDb(orgId)
  const intel = await db.supplierIntelligenceRecord.findFirst({ where: { id: intelId } })
  if (!intel) throw new AgentActionError("Discovered supplier not found", 404)
  if (intel.convertedSupplierId) throw new AgentActionError("Already added to your supplier records")

  const existing = await db.supplier.findFirst({ where: { name: intel.name } })
  if (existing) throw new AgentActionError(`A supplier named "${intel.name}" already exists in your records`)

  const notes = [
    "Added from SupplyX AI supplier discovery — details below are as stated by public sources and have not been verified.",
    intel.capabilities ? `Capabilities: ${intel.capabilities}` : null,
    intel.certifications.length ? `Certifications claimed: ${intel.certifications.join(", ")}` : null,
    intel.sourceUrls.length ? `Sources: ${intel.sourceUrls.join(" , ")}` : null,
  ]
    .filter(Boolean)
    .join("\n")

  const supplier = await db.supplier.create({
    data: {
      orgId,
      name: intel.name,
      country: intel.country,
      address: [intel.address, intel.city].filter(Boolean).join(", ") || null,
      website: intel.website,
      notes,
      contacts:
        intel.email || intel.phone
          ? { create: [{ name: "General enquiries", email: intel.email, phone: intel.phone, isPrimary: true }] }
          : undefined,
    },
  })

  await db.supplierIntelligenceRecord.update({ where: { id: intel.id }, data: { convertedSupplierId: supplier.id } })
  await logAudit({ orgId, userId, action: "create", entityType: "Supplier", entityId: supplier.id, after: supplier })
  return supplier
}

async function runAction(orgId: string, userId: string, type: AgentActionType, rawPayload: unknown) {
  switch (type) {
    case "createRequisition":
      return createRequisition(orgId, userId, AGENT_ACTION_SCHEMAS.createRequisition.parse(rawPayload))
    case "createRfq":
      return createRfq(orgId, userId, AGENT_ACTION_SCHEMAS.createRfq.parse(rawPayload))
    case "advanceShipment":
      return advanceShipmentMilestone(orgId, userId, AGENT_ACTION_SCHEMAS.advanceShipment.parse(rawPayload).shipmentId)
    case "addSupplierFromIntel":
      return addSupplierFromIntel(orgId, userId, AGENT_ACTION_SCHEMAS.addSupplierFromIntel.parse(rawPayload).intelId)
    case "sendSustainabilityRequest":
      return sendSustainabilityRequest(orgId, userId, AGENT_ACTION_SCHEMAS.sendSustainabilityRequest.parse(rawPayload).supplierId)
  }
}

/** Creates a PENDING request — the only thing an agent's tool is ever allowed to do with an action. */
export async function createAgentActionRequest(params: {
  orgId: string
  assignmentId: string | null
  agentKey: string
  requestedById: string | null
  type: AgentActionType
  title: string
  rationale?: string
  payload: unknown
}) {
  // Validate up-front so an agent learns immediately (as a tool error) that
  // its proposal is malformed, rather than a human approving something that
  // can never execute. The payload is re-validated again at execution time.
  const parsed = AGENT_ACTION_SCHEMAS[params.type].safeParse(params.payload)
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }
  }

  const request = await tenantDb(params.orgId).agentActionRequest.create({
    data: {
      orgId: params.orgId,
      assignmentId: params.assignmentId,
      agentKey: params.agentKey,
      actionType: params.type,
      title: params.title,
      rationale: params.rationale ?? null,
      payload: parsed.data as object,
      requestedById: params.requestedById,
    },
  })
  return { ok: true as const, request }
}

/**
 * A human's approve/reject decision. Approval executes immediately and
 * records the outcome on the request — EXECUTED with its result, or FAILED
 * with the error (e.g. the shipment was already delivered by then). The
 * PENDING→decided transition is a conditional updateMany so two people
 * clicking Approve at once can't both execute it.
 */
export async function decideAgentAction(orgId: string, userId: string, actionId: string, decision: "approve" | "reject", note?: string) {
  const db = tenantDb(orgId)
  const action = await db.agentActionRequest.findFirst({ where: { id: actionId } })
  if (!action) throw new AgentActionError("Action request not found", 404)
  if (!isAgentActionType(action.actionType)) throw new AgentActionError("Unknown action type")

  const claimed = await db.agentActionRequest.updateMany({
    where: { id: actionId, status: "PENDING" },
    data: { status: decision === "approve" ? "APPROVED" : "REJECTED", decidedById: userId, decidedAt: new Date(), decisionNote: note ?? null },
  })
  if (claimed.count === 0) throw new AgentActionError("This request has already been decided", 409)

  await logAudit({ orgId, userId, action: `agent_action_${decision}`, entityType: "AgentActionRequest", entityId: actionId, after: { actionType: action.actionType, note } })

  let updated
  if (decision === "reject") {
    updated = await db.agentActionRequest.findFirst({ where: { id: actionId } })
  } else {
    try {
      const result = await runAction(orgId, userId, action.actionType, action.payload)
      updated = await db.agentActionRequest.update({
        where: { id: actionId },
        data: { status: "EXECUTED", executionResult: JSON.parse(JSON.stringify(result ?? null)) },
      })
    } catch (error) {
      const message = error instanceof z.ZodError ? "The proposed data is no longer valid" : error instanceof Error ? error.message : "Execution failed"
      updated = await db.agentActionRequest.update({ where: { id: actionId }, data: { status: "FAILED", executionError: message } })
    }
  }

  await logAiSuggestion({
    orgId,
    userId,
    type: "agent_action",
    entityType: "AgentActionRequest",
    entityId: actionId,
    input: action.payload,
    accepted: decision === "approve",
  })

  if (action.assignmentId) await settleAssignmentStatus(orgId, action.assignmentId)
  return updated
}

/** An assignment waiting only on approvals becomes COMPLETED once none are left pending. */
export async function settleAssignmentStatus(orgId: string, assignmentId: string) {
  const pending = await prisma.agentActionRequest.count({ where: { orgId, assignmentId, status: "PENDING" } })
  await tenantDb(orgId).agentAssignment.updateMany({
    where: { id: assignmentId, status: { in: ["AWAITING_APPROVAL", "COMPLETED"] } },
    data: { status: pending > 0 ? "AWAITING_APPROVAL" : "COMPLETED" },
  })
}
