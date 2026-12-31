import { NextRequest, NextResponse, after } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireAgentSession } from "@/lib/ai/agent-auth"
import { failStaleRuns, runAssignment } from "@/lib/ai/agent-runtime"

export const maxDuration = 300

export const GET = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireAgentSession()
  const { id } = await params
  await failStaleRuns(orgId)

  // AgentRunStep has no orgId of its own — it's only ever read nested under this tenant-scoped assignment.
  const assignment = await tenantDb(orgId).agentAssignment.findFirst({
    where: { id },
    include: {
      createdBy: { select: { name: true } },
      steps: { orderBy: { stepIndex: "asc" } },
      report: true,
      actionRequests: { orderBy: { createdAt: "asc" }, include: { decidedBy: { select: { name: true } } } },
      supplierIntelligence: { orderBy: { name: "asc" } },
    },
  })
  if (!assignment) return NextResponse.json({ error: "Assignment not found" }, { status: 404 })
  return NextResponse.json(assignment)
})

/** Re-runs a FAILED assignment from scratch (its previous step trail is cleared; the audit log keeps the history). */
export const POST = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user } = await requireAgentSession()
  const { id } = await params
  const db = tenantDb(orgId)

  const assignment = await db.agentAssignment.findFirst({ where: { id } })
  if (!assignment) return NextResponse.json({ error: "Assignment not found" }, { status: 404 })
  if (assignment.status !== "FAILED") return NextResponse.json({ error: "Only a failed assignment can be retried" }, { status: 400 })

  await prisma.agentRunStep.deleteMany({ where: { assignmentId: assignment.id } })
  await db.agentAssignment.update({ where: { id }, data: { status: "QUEUED", error: null, startedAt: null, completedAt: null } })
  await logAudit({ orgId, userId: user.id, action: "retry", entityType: "AgentAssignment", entityId: id, before: { error: assignment.error } })

  after(() => runAssignment(id))
  return NextResponse.json({ ok: true }, { status: 202 })
})
