import { NextRequest, NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"
import { advanceShipmentMilestone } from "@/lib/shipments"

type Params = { params: Promise<{ id: string }> }

export const POST = withCarrierApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, carrierId, user } = await requireCarrierSession()
  const { id } = await params

  // Verify carrier ownership BEFORE calling the shared mutation — the same
  // "never trust an id the client sends" discipline as everywhere else,
  // just with carrierId as the extra boundary on top of orgId.
  const shipment = await tenantDb(orgId).shipment.findUnique({ where: { id } })
  if (!shipment || shipment.carrierId !== carrierId) {
    return NextResponse.json({ error: "Shipment not found" }, { status: 404 })
  }

  try {
    const updated = await advanceShipmentMilestone(orgId, user.id, id)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't advance shipment"
    return NextResponse.json({ error: message }, { status: 400 })
  }
})
