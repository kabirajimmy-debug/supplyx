import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getStripeClient, isStripeConfigured, ESTIMATED_UNIT_PRICE_USD } from "@/lib/stripe"

export const GET = withApiErrors(async () => {
  const { orgId, org } = await requireApiSession()
  const db = tenantDb(orgId)

  const periodStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const events = await db.usageEvent.findMany({ where: { createdAt: { gte: periodStart } } })

  const usageByType: Record<string, number> = {}
  for (const e of events) usageByType[e.eventType] = (usageByType[e.eventType] ?? 0) + 1

  const projectedCost = Object.entries(usageByType).reduce(
    (sum, [type, count]) => sum + count * (ESTIMATED_UNIT_PRICE_USD[type] ?? 0),
    0
  )

  let invoices: { id: string; amount: number; status: string; created: string }[] = []
  const stripeConfigured = isStripeConfigured()

  if (stripeConfigured) {
    const stripe = getStripeClient()
    if (stripe && org?.stripeCustomerId) {
      try {
        const list = await stripe.invoices.list({ customer: org.stripeCustomerId, limit: 10 })
        invoices = list.data.map((inv) => ({
          id: inv.id ?? "",
          amount: (inv.amount_paid ?? inv.amount_due ?? 0) / 100,
          status: inv.status ?? "unknown",
          created: new Date(inv.created * 1000).toISOString(),
        }))
      } catch (error) {
        console.error("Failed to fetch Stripe invoices:", error)
      }
    }
  }

  return NextResponse.json({
    stripeConfigured,
    periodStart: periodStart.toISOString(),
    usageByType,
    totalEvents: events.length,
    projectedCost,
    invoices,
  })
})
