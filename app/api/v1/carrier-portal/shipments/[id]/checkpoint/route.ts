import { NextRequest, NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"
import { checkpointSchema } from "@/lib/validations/pod"
import { recordCheckpoint } from "@/lib/pod"

type Params = { params: Promise<{ id: string }> }

export const POST = withCarrierApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, carrierId, user } = await requireCarrierSession()
  const { id: shipmentId } = await params
  const data = checkpointSchema.parse(await request.json())

  const shipment = await tenantDb(orgId).shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment || shipment.carrierId !== carrierId) {
    return NextResponse.json({ error: "Shipment not found" }, { status: 404 })
  }

  const checkpoint = await recordCheckpoint(orgId, user.id, shipmentId, data)
  return NextResponse.json(checkpoint, { status: 201 })
})
