import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { listTradesForOrg } from "@/lib/trades"

/**
 * Trading Community landing-dashboard KPIs for the caller's own org — every
 * figure computed live from real rows, same discipline as every other
 * dashboard in this app. No AI-recommendation or opportunity-matching
 * widgets here (deferred — would need fabricated data to look populated
 * on day one for a brand-new community).
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()

  const [myProfile, trades, myOpenCommunityRfqCount, verifiedCompanyCount] = await Promise.all([
    tenantDb(orgId).tradingProfile.findUnique({ where: { orgId } }),
    listTradesForOrg(orgId),
    tenantDb(orgId).rFQ.count({ where: { visibility: { not: "PRIVATE" }, status: "OPEN" } }),
    prisma.tradingProfile.count({ where: { verificationStatus: "VERIFIED", isPublished: true } }),
  ])

  const activeTrades = trades.filter((t) => t.status !== "COMPLETED" && t.status !== "CANCELLED")
  const partnerOrgIds = new Set(trades.map((t) => (t.buyerOrgId === orgId ? t.sellerOrgId : t.buyerOrgId)))

  return NextResponse.json({
    hasPublishedProfile: !!myProfile?.isPublished,
    verificationStatus: myProfile?.verificationStatus ?? null,
    activeTradingPartners: partnerOrgIds.size,
    myOpenCommunityRfqs: myOpenCommunityRfqCount,
    activeTrades: activeTrades.length,
    totalTrades: trades.length,
    verifiedCompaniesInCommunity: verifiedCompanyCount,
  })
})
