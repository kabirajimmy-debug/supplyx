import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { carrierRateSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: carrierId } = await params
  const data = carrierRateSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const carrier = await db.carrier.findUnique({ where: { id: carrierId } })
  if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })

  const rate = await db.carrierRate.create({
    data: {
      carrierId,
      originLocation: data.originLocation,
      destLocation: data.destLocation,
      vehicleType: data.vehicleType || null,
      rate: data.rate,
      currency: data.currency,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "add_rate", entityType: "Carrier", entityId: carrierId, after: rate })
  return NextResponse.json(rate, { status: 201 })
})
