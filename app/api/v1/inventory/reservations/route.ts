import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { stockReservationSchema } from "@/lib/validations/warehouse"
import { reserveStock, InventoryError } from "@/lib/inventory"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const reservations = await tenantDb(orgId).stockReservation.findMany({
    where: { status: "ACTIVE" },
    include: { product: { select: { sku: true, name: true } }, warehouse: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json({ reservations })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = stockReservationSchema.parse(await request.json())

  try {
    const reservation = await reserveStock({ orgId, userId: user.id, ...data })
    return NextResponse.json(reservation, { status: 201 })
  } catch (error) {
    if (error instanceof InventoryError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    throw error
  }
})
