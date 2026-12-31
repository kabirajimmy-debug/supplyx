import { NextRequest, NextResponse, after } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { requireAgentSession } from "@/lib/ai/agent-auth"
import { AGENT_KEYS, AGENT_REPORT_TYPES, AGENTS_BY_KEY } from "@/lib/ai/agent-registry"
import { describeAgentToolNames } from "@/lib/ai/agent-tools"
import { createAssignment, failStaleRuns, runAssignment } from "@/lib/ai/agent-runtime"

// The run continues in after() once the 202 is sent, bounded by this route's max duration.
export const maxDuration = 300

const MAX_CONCURRENT_RUNS = 3

const createSchema = z.object({
  agentKey: z.enum([...AGENT_KEYS, "auto"]),
  collaboratorKeys: z.array(z.enum(AGENT_KEYS)).default([]),
  title: z.string().trim().min(3).max(200),
  objective: z.string().trim().min(10).max(4000),
  constraints: z.string().trim().max(2000).optional(),
  reportType: z.enum(AGENT_REPORT_TYPES).optional(),
})

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireAgentSession()
  await failStaleRuns(orgId)
  const status = z.enum(["QUEUED", "RUNNING", "AWAITING_APPROVAL", "COMPLETED", "FAILED"]).optional().parse(request.nextUrl.searchParams.get("status") ?? undefined)
  const agentKey = request.nextUrl.searchParams.get("agentKey")

  const assignments = await tenantDb(orgId).agentAssignment.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(agentKey ? { agentKey } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      agentKey: true,
      collaboratorKeys: true,
      reportType: true,
      title: true,
      status: true,
      summary: true,
      error: true,
      createdAt: true,
      startedAt: true,
      completedAt: true,
      createdBy: { select: { name: true } },
      _count: { select: { steps: true, actionRequests: true, supplierIntelligence: true } },
      report: { select: { id: true } },
    },
  })
  return NextResponse.json({ assignments })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireAgentSession()
  const data = createSchema.parse(await request.json())

  const db = tenantDb(orgId)
  if (data.agentKey !== "auto") {
    const setting = await db.agentSetting.findFirst({ where: { agentKey: data.agentKey } })
    if (setting && !setting.enabled) return NextResponse.json({ error: "That agent is deactivated for your organization" }, { status: 400 })
    if (describeAgentToolNames(AGENTS_BY_KEY[data.agentKey], org).tools.length === 0) {
      return NextResponse.json({ error: "None of this agent's capabilities are included in your plan" }, { status: 403 })
    }
  }

  await failStaleRuns(orgId)
  const active = await db.agentAssignment.count({ where: { status: { in: ["QUEUED", "RUNNING"] } } })
  if (active >= MAX_CONCURRENT_RUNS) {
    return NextResponse.json({ error: `Your organization already has ${active} assignments running — wait for one to finish.` }, { status: 429 })
  }

  const assignment = await createAssignment({ orgId, userId: user.id, ...data })
  after(() => runAssignment(assignment.id))
  return NextResponse.json(assignment, { status: 202 })
})
