import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { generateQuoteRecommendation } from "@/lib/ai/quote-recommendation"
import { isAiConfigured } from "@/lib/ai/client"
import { hasEntitlement } from "@/lib/entitlements"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params

  const aiEntitled = !org.subscriptionPlan || hasEntitlement(org, "advisor")
  let recommendation: string | null = null
  if (isAiConfigured() && aiEntitled) {
    try {
      recommendation = await generateQuoteRecommendation(orgId, user.id, id)
    } catch (error) {
      console.error("Quote recommendation generation failed:", error)
    }
  }

  return NextResponse.json({ recommendation, aiConfigured: isAiConfigured() && aiEntitled })
})
