import { NextResponse } from "next/server"
import { requireApiSession, requireAiEntitlement, withApiErrors } from "@/lib/api-auth"
import { computeAdvisorItems } from "@/lib/ai/advisor"
import { isAiConfigured } from "@/lib/ai/client"

/**
 * The flagged items, computed from live data. Returns straight away — the AI
 * narrative is fetched separately from ./summary so a slow or unreachable AI
 * service never delays the items themselves.
 */
export const GET = withApiErrors(async () => {
  const { orgId, org } = await requireApiSession()
  requireAiEntitlement(org)
  const items = await computeAdvisorItems(orgId)
  return NextResponse.json({ items, aiConfigured: isAiConfigured() })
})
