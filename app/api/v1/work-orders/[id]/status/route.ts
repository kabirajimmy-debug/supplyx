import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { workOrderStatusSchema } from "@/lib/validations/maintenance"
import { transitionWorkOrder } from "@/lib/maintenance"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { status } = workOrderStatusSchema.parse(await request.json())

  try {
    const updated = await transitionWorkOrder(orgId, user.id, id, status)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't update status"
    const statusCode = message === "Work order not found" ? 404 : 400
    return NextResponse.json({ error: message }, { status: statusCode })
  }
})
