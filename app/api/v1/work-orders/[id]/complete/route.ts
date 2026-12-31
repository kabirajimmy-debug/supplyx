import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { completeWorkOrderSchema } from "@/lib/validations/maintenance"
import { completeWorkOrder } from "@/lib/maintenance"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const extra = completeWorkOrderSchema.parse(body)

  try {
    const updated = await completeWorkOrder(orgId, user.id, id, extra)
    return NextResponse.json(updated)
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Couldn't complete work order" }, { status: 400 })
  }
})
