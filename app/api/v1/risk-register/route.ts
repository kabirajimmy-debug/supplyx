import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { computeRiskItems, summarizeRiskTotals } from "@/lib/risk"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const items = await computeRiskItems(orgId)
  return NextResponse.json({ items, totals: summarizeRiskTotals(items) })
})
