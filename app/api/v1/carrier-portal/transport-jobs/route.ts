import { NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"

/**
 * Open jobs are a marketplace — every carrier registered with this org sees
 * every OPEN/QUOTED job (filtered by orgId only, not carrierId), the same
 * way real freight marketplaces work. Each carrier's own submitted quote is
 * still only ever written under their own session-verified carrierId. Jobs
 * this carrier has actually won (bookedCarrierId match) are included too,
 * regardless of status, so they can capture proof of delivery.
 */
export const GET = withCarrierApiErrors(async () => {
  const { orgId, carrierId } = await requireCarrierSession()
  const db = tenantDb(orgId)

  const jobs = await db.transportJob.findMany({
    where: { OR: [{ status: { in: ["OPEN", "QUOTED"] } }, { bookedCarrierId: carrierId }] },
    orderBy: { createdAt: "desc" },
    include: {
      quotes: { where: { carrierId }, select: { id: true, price: true, currency: true, etaDays: true, status: true } },
      proofOfDelivery: { select: { id: true } },
    },
  })

  return NextResponse.json({ jobs })
})
