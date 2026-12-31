import { NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withCarrierApiErrors(async () => {
  const { orgId, carrierId } = await requireCarrierSession()

  // tenantDb(orgId) enforces the org boundary; the explicit carrierId filter
  // here is the second, carrier-specific boundary — without it this would
  // return every shipment in the org, not just this carrier's own.
  const shipments = await tenantDb(orgId).shipment.findMany({
    where: { carrierId },
    orderBy: { createdAt: "desc" },
    include: { po: { select: { poNumber: true } }, containers: true },
  })

  return NextResponse.json({ shipments })
})
