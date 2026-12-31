import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { releaseReservation, InventoryError } from "@/lib/inventory"

type Params = { params: Promise<{ id: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  try {
    const reservation = await releaseReservation(orgId, user.id, id)
    return NextResponse.json(reservation)
  } catch (error) {
    if (error instanceof InventoryError) {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }
    throw error
  }
})
