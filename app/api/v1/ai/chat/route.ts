import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import type { UIMessage } from "ai"
import { requireApiSession, requireAiEntitlement } from "@/lib/api-auth"
import { runChat } from "@/lib/ai/orchestrator"
import { isAiConfigured } from "@/lib/ai/client"

export const maxDuration = 30

const bodySchema = z.object({
  messages: z.array(z.any()) as z.ZodType<UIMessage[]>,
  conversationId: z.string().optional(),
})

export async function POST(request: NextRequest) {
  if (!isAiConfigured()) {
    return NextResponse.json({ error: "SupplyX AI isn't configured yet (missing GEMINI_API_KEY)." }, { status: 503 })
  }

  let orgId: string, userId: string
  try {
    const session = await requireApiSession()
    requireAiEntitlement(session.org)
    orgId = session.orgId
    userId = session.user.id
  } catch (error) {
    const status = error instanceof Error && "status" in error ? (error as { status: number }).status : 401
    const message = error instanceof Error ? error.message : "Not authenticated"
    return NextResponse.json({ error: message }, { status })
  }

  const { messages, conversationId } = bodySchema.parse(await request.json())

  const { response } = await runChat({ orgId, userId, conversationId, messages })
  return response
}
