import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireAgentSession, requireAgentManager } from "@/lib/ai/agent-auth"
import { AGENT_KEYS } from "@/lib/ai/agent-registry"

const createSchema = z.object({
  agentKey: z.enum(AGENT_KEYS).nullable(),
  kind: z.enum(["CONTEXT", "RULE", "DECISION"]),
  content: z.string().trim().min(3).max(2000),
})

export const GET = withApiErrors(async () => {
  const { orgId } = await requireAgentSession()
  const memories = await tenantDb(orgId).agentMemory.findMany({ orderBy: { createdAt: "desc" }, take: 200 })
  return NextResponse.json({ memories })
})

/** Human-written memory (company context, standing rules, decisions) is verified by definition; agents only ever write unverified LESSONs. */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireAgentManager()
  const data = createSchema.parse(await request.json())
  const memory = await tenantDb(orgId).agentMemory.create({
    data: { orgId, agentKey: data.agentKey, kind: data.kind, content: data.content, isVerified: true, createdById: user.id },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "AgentMemory", entityId: memory.id, after: memory })
  return NextResponse.json(memory, { status: 201 })
})
