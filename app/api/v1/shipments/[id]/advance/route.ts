import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { advanceShipmentMilestone } from "@/lib/shipments"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  try {
    const updated = await advanceShipmentMilestone(orgId, user.id, id)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't advance shipment"
    const status = message === "Shipment not found" ? 404 : 400
    return NextResponse.json({ error: message }, { status })
  }
})
