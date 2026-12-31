import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { requireAgentManager } from "@/lib/ai/agent-auth"
import { AgentActionError, decideAgentAction } from "@/lib/ai/agent-actions"

const bodySchema = z.object({ decision: z.enum(["approve", "reject"]), note: z.string().max(1000).optional() })

/** The human approval step — the only path by which an agent-requested action ever executes. */
export const POST = withApiErrors(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user } = await requireAgentManager()
  const { id } = await params
  const { decision, note } = bodySchema.parse(await request.json())

  try {
    const action = await decideAgentAction(orgId, user.id, id, decision, note)
    return NextResponse.json(action)
  } catch (error) {
    if (error instanceof AgentActionError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
