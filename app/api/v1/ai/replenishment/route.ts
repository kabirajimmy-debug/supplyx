import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { computeReplenishmentSuggestions, generateReplenishmentRationale } from "@/lib/ai/replenishment"
import { isAiConfigured } from "@/lib/ai/client"
import { hasEntitlement } from "@/lib/entitlements"

export const GET = withApiErrors(async () => {
  const { orgId, user, org } = await requireApiSession()
  // The suggestion list itself is core procurement functionality — useful
  // with zero AI involved — so it's never gated. Only the optional AI
  // rationale narration requires the AI entitlement, same as it already
  // requires isAiConfigured(); this isn't a new restriction on the feature
  // that matters, just closing the gap where a plan without AI could still
  // reach the narration call directly.
  const aiEntitled = !org.subscriptionPlan || hasEntitlement(org, "advisor")
  const suggestions = await computeReplenishmentSuggestions(orgId)

  let rationale: Record<string, string> | null = null
  if (isAiConfigured() && aiEntitled) {
    try {
      rationale = await generateReplenishmentRationale(orgId, user.id, suggestions)
    } catch (error) {
      console.error("Replenishment rationale generation failed:", error)
    }
  }

  return NextResponse.json({ suggestions, rationale, aiConfigured: isAiConfigured() && aiEntitled })
})
