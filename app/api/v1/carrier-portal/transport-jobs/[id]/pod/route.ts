import { NextRequest, NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"
import { proofOfDeliverySchema } from "@/lib/validations/pod"
import { recordTransportJobProofOfDelivery } from "@/lib/pod"

type Params = { params: Promise<{ id: string }> }

export const POST = withCarrierApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, carrierId, user } = await requireCarrierSession()
  const { id: jobId } = await params
  const data = proofOfDeliverySchema.parse(await request.json())

  const job = await tenantDb(orgId).transportJob.findUnique({ where: { id: jobId } })
  if (!job || job.bookedCarrierId !== carrierId) {
    return NextResponse.json({ error: "Transport job not found" }, { status: 404 })
  }

  try {
    const pod = await recordTransportJobProofOfDelivery(orgId, user.id, jobId, data)
    return NextResponse.json(pod, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't record proof of delivery"
    return NextResponse.json({ error: message }, { status: 400 })
  }
})
