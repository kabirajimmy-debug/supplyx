import { tenantDb } from "@/lib/tenant-db"

interface LogAiSuggestionParams {
  orgId: string
  userId: string | null
  type: string
  entityType?: string
  entityId?: string
  input?: unknown
  output?: unknown
  accepted?: boolean
}

/**
 * Records what the AI suggested (and, once known, whether a human accepted
 * it) — see AiSuggestionLog in schema.prisma. This is a secondary
 * observability record, never the source of truth for a real mutation, so
 * (like emitUsageEvent in lib/billing.ts) it never throws — a logging
 * hiccup here must never mask a caller's already-successful primary result.
 */
export async function logAiSuggestion({ orgId, userId, type, entityType, entityId, input, output, accepted }: LogAiSuggestionParams) {
  try {
    const db = tenantDb(orgId)
    return await db.aiSuggestionLog.create({
      data: {
        orgId,
        userId,
        type,
        entityType,
        entityId,
        input: input === undefined ? undefined : (input as object),
        output: output === undefined ? undefined : (output as object),
        accepted,
      },
    })
  } catch (error) {
    console.error("logAiSuggestion failed (non-fatal):", error)
    return null
  }
}
