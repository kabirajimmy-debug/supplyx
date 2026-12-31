import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"

/**
 * Trading Community platform overview for Super Admin — every figure
 * computed live from real rows (same discipline as /api/v1/superadmin/overview),
 * nothing fabricated. Community-admin richness beyond this list +
 * approve/suspend is explicitly deferred per the Trading Community plan.
 */
export const GET = withSuperAdminApiErrors(async () => {
  await requireSuperAdminSession()

  const [profiles, openCommunityRfqCount, trades, publishedListingCount] = await Promise.all([
    prisma.tradingProfile.findMany({
      include: { org: { select: { id: true, name: true, country: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.rFQ.count({ where: { visibility: { not: "PRIVATE" }, status: "OPEN" } }),
    prisma.trade.findMany({ select: { status: true, value: true } }),
    prisma.marketplaceListing.count({ where: { visibility: { not: "PRIVATE" }, publishedAt: { not: null } } }),
  ])

  const verifiedCount = profiles.filter((p) => p.verificationStatus === "VERIFIED").length
  const publishedCount = profiles.filter((p) => p.isPublished).length
  const activeTradeCount = trades.filter((t) => t.status !== "COMPLETED" && t.status !== "CANCELLED").length
  const completedTradeCount = trades.filter((t) => t.status === "COMPLETED").length
  const totalTradeValue = trades.reduce((sum, t) => sum + (t.value ? Number(t.value) : 0), 0)

  return NextResponse.json({
    summary: {
      registeredCompanies: profiles.length,
      publishedCompanies: publishedCount,
      verifiedCompanies: verifiedCount,
      openCommunityRfqs: openCommunityRfqCount,
      publishedListings: publishedListingCount,
      activeTrades: activeTradeCount,
      completedTrades: completedTradeCount,
      totalTradeValue,
    },
    profiles,
  })
})
