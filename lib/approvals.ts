import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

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
  if (!request) throw new Error("Approval request not found")
  if (request.status !== "PENDING") throw new Error("This approval request has already been decided")

  const steps = request.workflow
    ? ((request.workflow.steps as unknown as WorkflowStep[]).slice().sort((a, b) => a.stepOrder - b.stepOrder))
    : []
  const currentStepConfig = steps[request.currentStep]

  if (currentStepConfig && currentStepConfig.roleName !== params.userRoleName) {
    throw new Error(`Only a ${currentStepConfig.roleName} can act on this approval step`)
  }

  await db.approvalDecision.create({
    data: {
      approvalRequestId: request.id,
      stepIndex: request.currentStep,
      approverId: params.userId,
      decision: params.decision,
      note: params.note,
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
