import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { transportJobSchema } from "@/lib/validations/transport"
import { createTransportJob } from "@/lib/transport"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const jobs = await db.transportJob.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      bookedCarrier: { select: { name: true } },
      quotes: { include: { carrier: { select: { name: true, rating: true } } } },
      shipment: { select: { referenceNumber: true } },
    },
  })
  return NextResponse.json({ jobs })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = transportJobSchema.parse(await request.json())
  const job = await createTransportJob(orgId, user.id, data)
  return NextResponse.json(job, { status: 201 })
})
