import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { computeAdvisorItems } from "@/lib/ai/advisor"
import { notifyOrgUsers } from "@/lib/notifications"

const ALERT_LOOKBACK_HOURS = 24

/**
 * SupplyX AI's Proactive AI sweep — Vercel Cron hits this on a schedule
 * (see vercel.json), same guard/iteration pattern as
 * app/api/cron/generate-pm-work-orders/route.ts. Turns CRITICAL/HIGH items
 * that computeAdvisorItems() already computes deterministically (real
 * stockout/delay/budget/match risk, not fabricated) into real Notification
 * rows — the same items a user would see by opening the SupplyX AI page,
 * surfaced without them having to ask. De-duplicated per org+entity within
 * a rolling window so the same overdue PO doesn't re-notify on every run.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const orgs = await prisma.organization.findMany({ select: { id: true } })
  const since = new Date(Date.now() - ALERT_LOOKBACK_HOURS * 60 * 60 * 1000)
  const results: { orgId: string; notified: number }[] = []

  for (const org of orgs) {
    try {
      const items = await computeAdvisorItems(org.id)
      const urgent = items.filter((i) => i.level === "CRITICAL" || i.level === "HIGH")
      if (urgent.length === 0) continue

      const db = tenantDb(org.id)
      let notified = 0

      for (const item of urgent) {
        const dedupeType = `proactive_alert:${item.entityType}:${item.entityId}`
        const existing = await db.notification.findFirst({ where: { type: dedupeType, createdAt: { gte: since } } })
        if (existing) continue

        await notifyOrgUsers(org.id, dedupeType, `[${item.level}] ${item.dimension}: ${item.subject} — ${item.detail}`)
        notified++
      }

      if (notified > 0) results.push({ orgId: org.id, notified })
    } catch (error) {
      console.error(`AI proactive alert sweep failed for org ${org.id}:`, error)
    }
  }

  return NextResponse.json({ orgsProcessed: orgs.length, results })
}
