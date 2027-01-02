import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { ApiUserError } from "@/lib/api-auth"

interface WorkflowStep {
  stepOrder: number
  roleName: string
  minAmount?: number
  maxAmount?: number
}

/**
 * Starts an approval request for an entity against its org's active workflow
 * for that entityType (if one exists — picking the step whose amount range
 * contains `amount`). If no workflow is configured, there's nothing to
 * gate on, so the caller should treat the entity as auto-approved.
 */
export async function startApproval(params: {
  orgId: string
  entityType: string
  entityId: string
  amount?: number
  requestedById?: string
}) {
  const db = tenantDb(params.orgId)
  const workflow = await db.approvalWorkflow.findFirst({
    where: { entityType: params.entityType, isActive: true },
  })

  if (!workflow) return null

  const steps = (workflow.steps as unknown as WorkflowStep[]).slice().sort((a, b) => a.stepOrder - b.stepOrder)
  const amount = params.amount ?? 0
  const startStep = steps.findIndex(
    (s) => (s.minAmount === undefined || amount >= s.minAmount) && (s.maxAmount === undefined || amount <= s.maxAmount)
  )

  return db.approvalRequest.create({
    data: {
      orgId: params.orgId,
      entityType: params.entityType,
      entityId: params.entityId,
      workflowId: workflow.id,
      currentStep: startStep === -1 ? 0 : startStep,
      amount: params.amount,
      requestedById: params.requestedById,
    },
  })
}

/**
 * Records a decision on the current step. Returns the updated request status
 * so the caller can sync the parent entity's own status field.
 */
export async function decideApproval(params: {
  orgId: string
  userId: string
  userRoleName: string | null
  approvalRequestId: string
  decision: "APPROVED" | "REJECTED"
  note?: string
}) {
  const db = tenantDb(params.orgId)
  const request = await db.approvalRequest.findUnique({
    where: { id: params.approvalRequestId },
    include: { workflow: true },
  })
  if (!request) throw new ApiUserError("Approval request not found", 404)
  if (request.status !== "PENDING") throw new ApiUserError("This approval request has already been decided")

  const steps = request.workflow
    ? ((request.workflow.steps as unknown as WorkflowStep[]).slice().sort((a, b) => a.stepOrder - b.stepOrder))
    : []
  const currentStepConfig = steps[request.currentStep]

  if (currentStepConfig && currentStepConfig.roleName !== params.userRoleName) {
    throw new ApiUserError(`Only a ${currentStepConfig.roleName} can act on this approval step`, 403)
  }

  // Segregation of duties: whoever submitted a request can't approve it (rejecting/withdrawing is fine).
  const requesterId = request.requestedById ?? (await legacyRequesterId(params.orgId, request.entityType, request.entityId))
  let selfApproved = false
  if (params.decision === "APPROVED" && requesterId && requesterId === params.userId) {
    const org = await db.organization.findUnique({ where: { id: params.orgId }, select: { allowSelfApproval: true } })
    if (!org?.allowSelfApproval) {
      throw new ApiUserError("You submitted this request, so someone else must approve it", 403)
    }
    selfApproved = true
  }

  await db.approvalDecision.create({
    data: {
      approvalRequestId: request.id,
      stepIndex: request.currentStep,
      approverId: params.userId,
      decision: params.decision,
      note: selfApproved ? `[Self-approved: submitter approved their own request]${params.note ? ` ${params.note}` : ""}` : params.note,
    },
  })

  const isLastStep = request.currentStep >= steps.length - 1
  const nextStatus = params.decision === "REJECTED" ? "REJECTED" : isLastStep ? "APPROVED" : "PENDING"
  const nextStep = params.decision === "APPROVED" && !isLastStep ? request.currentStep + 1 : request.currentStep

  const updated = await db.approvalRequest.update({
    where: { id: request.id },
    data: { status: nextStatus, currentStep: nextStep },
  })

  await logAudit({
    orgId: params.orgId,
    userId: params.userId,
    action: params.decision === "APPROVED" ? "approve" : "reject",
    entityType: request.entityType,
    entityId: request.entityId,
    after: { step: request.currentStep, decision: params.decision, note: params.note ?? null },
  })

  return updated
}

/** Requests created before requestedById existed: fall back to the entity's own requester field. */
async function legacyRequesterId(orgId: string, entityType: string, entityId: string) {
  if (entityType === "Requisition") {
    const r = await tenantDb(orgId).requisition.findUnique({ where: { id: entityId }, select: { requestedById: true } })
    return r?.requestedById ?? null
  }
  return null
}
