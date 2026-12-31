import { createHash } from "node:crypto"
import { NextResponse } from "next/server"
import { requireApiSession, requireAiEntitlement, withApiErrors } from "@/lib/api-auth"
import { computeAdvisorItems, generateAdvisorSummary } from "@/lib/ai/advisor"
import { isAiConfigured } from "@/lib/ai/client"
import { getCachedOrFetch } from "@/lib/cache"

const SUMMARY_TTL_SECONDS = 30 * 60

/**
 * The AI-written "what to look at first" brief over the current flagged items.
 * Cached for 30 minutes per set of items (Redis, when configured), so revisiting
 * the page does not call the AI service again unless the items changed.
 * Returns 503 when the AI service fails or times out; the page then simply
 * shows the items without a summary.
 */
export const GET = withApiErrors(async () => {
  const { orgId, user, org } = await requireApiSession()
  requireAiEntitlement(org)
  if (!isAiConfigured()) return NextResponse.json({ summary: null, aiConfigured: false })

  const items = await computeAdvisorItems(orgId)
  if (items.length === 0) return NextResponse.json({ summary: null, aiConfigured: true })

  const fingerprint = createHash("sha256")
    .update(JSON.stringify(items.slice(0, 12).map((i) => [i.level, i.dimension, i.subject, i.detail])))
    .digest("hex")
    .slice(0, 16)
  try {
    const summary = await getCachedOrFetch(orgId, `ai-advisor-summary:${fingerprint}`, () => generateAdvisorSummary(orgId, user.id, items), {
      ttlSeconds: SUMMARY_TTL_SECONDS,
      tags: ["ai-advisor"],
    })
    return NextResponse.json({ summary, aiConfigured: true })
  } catch (error) {
    console.error("Advisor summary generation failed:", error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "The AI summary isn't available right now" }, { status: 503 })
  }
})
