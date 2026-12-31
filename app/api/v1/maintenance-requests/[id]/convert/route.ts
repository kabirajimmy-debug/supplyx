import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { convertRequestToWorkOrder } from "@/lib/maintenance-requests"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  try {
    const result = await convertRequestToWorkOrder(orgId, user.id, id)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't convert request"
    return NextResponse.json({ error: message }, { status: message === "Maintenance request not found" ? 404 : 400 })
  }
})
