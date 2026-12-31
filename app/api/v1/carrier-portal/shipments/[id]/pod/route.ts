import { NextRequest, NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"
import { proofOfDeliverySchema } from "@/lib/validations/pod"
import { recordShipmentProofOfDelivery } from "@/lib/pod"

type Params = { params: Promise<{ id: string }> }

export const POST = withCarrierApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, carrierId, user } = await requireCarrierSession()
  const { id: shipmentId } = await params
  const data = proofOfDeliverySchema.parse(await request.json())

  const shipment = await tenantDb(orgId).shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment || shipment.carrierId !== carrierId) {
    return NextResponse.json({ error: "Shipment not found" }, { status: 404 })
  }

  try {
    const pod = await recordShipmentProofOfDelivery(orgId, user.id, shipmentId, data)
    return NextResponse.json(pod, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't record proof of delivery"
    return NextResponse.json({ error: message }, { status: 400 })
  }
})
