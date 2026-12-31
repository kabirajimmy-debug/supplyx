import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { checkMaterialAvailability } from "@/lib/manufacturing"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const order = await tenantDb(orgId).productionOrder.findUnique({ where: { id } })
  if (!order) return NextResponse.json({ error: "Production order not found" }, { status: 404 })

  const availability = await checkMaterialAvailability(orgId, order.bomId, Number(order.qty), order.warehouseId)
  return NextResponse.json(availability)
})
