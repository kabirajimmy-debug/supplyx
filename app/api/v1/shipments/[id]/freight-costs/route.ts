import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { freightCostSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId } = await params
  const body = await request.json()
  const data = freightCostSchema.parse(body)

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const cost = await db.freightCost.create({
    data: { shipmentId, type: data.type, amount: data.amount, currency: data.currency },
  })

  await logAudit({ orgId, userId: user.id, action: "add_freight_cost", entityType: "Shipment", entityId: shipmentId, after: cost })

  return NextResponse.json(cost, { status: 201 })
})
