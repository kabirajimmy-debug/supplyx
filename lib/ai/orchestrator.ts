import { streamText, convertToModelMessages, stepCountIs, type UIMessage } from "ai"
import { tenantDb } from "@/lib/tenant-db"
import { getAiModel } from "@/lib/ai/client"
import { buildOrgScopedTools } from "@/lib/ai/tools"
import { logAiSuggestion } from "@/lib/ai/log"

const SYSTEM_PROMPT = `You are SupplyX AI, the intelligence layer built into Global Supply Chain Cloud. You are
not a generic chat assistant — you are a specialized supply-chain analyst with access to this
organization's own real data through the tools provided. You can only see the current
organization's own data — you have no ability to see any other organization's data, and you must
never claim otherwise. Always use the tools to answer factual questions about suppliers, purchase
orders, shipments, inventory, or spend — never guess or fabricate numbers. Be concise. When a tool
returns no results, say so plainly rather than inventing an answer.

You can also PROPOSE two kinds of action, using proposeCreateRequisition and proposeAdvanceShipment:
these tools never write anything themselves — they only prepare a proposal that the UI shows the
user as a confirm/cancel card. Nothing happens until the user clicks Confirm. Never claim you
"created" or "advanced" something after calling a propose tool — say you've prepared it for their
review. For anything outside those two proposal types, say plainly that you can't take that action
yet and the user should use the relevant page directly.`

function extractText(message: UIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
}

interface RunChatParams {
  orgId: string
  userId: string
  conversationId?: string
  messages: UIMessage[]
}

/**
 * The SupplyX AI orchestrator — the one place that owns conversation
 * lifecycle, tool assembly, and provider selection for the chat surface.
 * app/api/v1/ai/chat/route.ts is a thin HTTP wrapper around this; later
 * phases (intent routing, multi-agent dispatch) extend this function
 * without the route ever needing to change again.
 *
 * The client sends only its newest message plus a conversationId (see
 * components/ai/chat-panel.tsx) — the server, not the client, is the source
 * of truth for everything before it. A client-supplied conversationId for
 * an EXISTING conversation is never trusted blindly: ownership is
 * re-verified against the real session's orgId/userId on every request,
 * exactly like every other cross-request identifier in this app. A missing
 * or unowned id just means a fresh conversation gets created under that id
 * instead — it never grants access to someone else's conversation.
 */
export async function runChat({ orgId, userId, conversationId, messages }: RunChatParams) {
  const db = tenantDb(orgId)

  let conversation = conversationId ? await db.aIConversation.findFirst({ where: { id: conversationId, userId } }) : null

  if (!conversation) {
    conversation = await db.aIConversation.create({
      // A client-generated id for a brand-new row grants no privilege (the
      // row doesn't exist yet) — same safe pattern as any client-chosen
      // idempotency key. Falls back to Prisma's own cuid() if omitted.
      data: conversationId ? { id: conversationId, orgId, userId } : { orgId, userId },
    })
  }

  const priorMessages = await db.aIMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
  })

  const newMessage = messages[messages.length - 1]
  const history: UIMessage[] = priorMessages.map((m) => m.content as unknown as UIMessage)

  if (newMessage?.role === "user") {
    history.push(newMessage)
    await db.aIMessage.create({ data: { conversationId: conversation.id, role: "user", content: newMessage as object } })

    if (!conversation.title) {
      const text = extractText(newMessage).trim()
      if (text) await db.aIConversation.update({ where: { id: conversation.id }, data: { title: text.slice(0, 80) } })
    }
  }

  const conversationIdForClosure = conversation.id

  const result = streamText({
    model: getAiModel("chat"),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(history),
    tools: buildOrgScopedTools(orgId),
    stopWhen: stepCountIs(5),
  })

  const response = result.toUIMessageStreamResponse({
    originalMessages: history,
    onFinish: async ({ messages: finalMessages }) => {
      const assistantMessage = finalMessages[finalMessages.length - 1]
      if (assistantMessage?.role === "assistant") {
        await db.aIMessage.create({
          data: { conversationId: conversationIdForClosure, role: "assistant", content: assistantMessage as object },
        })
      }
      // Any update() call bumps the @updatedAt field even with no other
      // changed columns — this is what keeps the history list's "most
      // recently active" ordering correct.
      await db.aIConversation.update({ where: { id: conversationIdForClosure }, data: {} })
      await logAiSuggestion({ orgId, userId, type: "chat_turn", entityType: "AIConversation", entityId: conversationIdForClosure })
    },
  })

  return { response, conversationId: conversation.id }
}
