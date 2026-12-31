import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"

function monthKey(date: Date) {
  return date.toISOString().slice(0, 7)
}

/**
 * Platform-wide overview — every figure computed live from real rows across
 * all organizations (never fabricated). Deliberately omits "System Health"/
 * "API usage" widgets: those need real infrastructure metrics this app
 * doesn't collect yet, so they're not mocked here.
 */
export const GET = withSuperAdminApiErrors(async () => {
  await requireSuperAdminSession()

  const [orgs, totalUsers, activeUsers, plans] = await Promise.all([
    prisma.organization.findMany({ select: { status: true, createdAt: true, subscriptionPlanId: true } }),
    prisma.user.count(),
    prisma.user.count({ where: { status: "active" } }),
    prisma.subscriptionPlan.findMany({ select: { id: true, monthlyPrice: true } }),
  ])

  const usersByMonth = await prisma.user.findMany({ select: { createdAt: true } })

  const statusCounts = { PENDING: 0, ACTIVE: 0, TRIAL: 0, SUSPENDED: 0, CANCELLED: 0, EXPIRED: 0 }
  for (const org of orgs) statusCounts[org.status]++

  const planPriceById = new Map(plans.map((p) => [p.id, p.monthlyPrice ? Number(p.monthlyPrice) : 0]))
  const activeSubscriptions = orgs.filter((o) => o.status === "ACTIVE" || o.status === "TRIAL").length
  const monthlyRecurringRevenue = orgs
    .filter((o) => o.status === "ACTIVE" && o.subscriptionPlanId)
    .reduce((sum, o) => sum + (planPriceById.get(o.subscriptionPlanId!) ?? 0), 0)

  const orgGrowth = new Map<string, number>()
  for (const org of orgs) {
    const key = monthKey(org.createdAt)
    orgGrowth.set(key, (orgGrowth.get(key) ?? 0) + 1)
  }

  const userGrowth = new Map<string, number>()
  for (const u of usersByMonth) {
    const key = monthKey(u.createdAt)
    userGrowth.set(key, (userGrowth.get(key) ?? 0) + 1)
  }

  return NextResponse.json({
    totalOrganizations: orgs.length,
    statusCounts,
    totalUsers,
    activeUsers,
    activeSubscriptions,
    monthlyRecurringRevenue,
    annualRecurringRevenue: monthlyRecurringRevenue * 12,
    orgGrowth: [...orgGrowth.entries()].map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month)),
    userGrowth: [...userGrowth.entries()].map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month)),
  })
})
