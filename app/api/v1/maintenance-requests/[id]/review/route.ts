import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { reviewMaintenanceRequestSchema } from "@/lib/validations/maintenance-requests"
import { reviewMaintenanceRequest } from "@/lib/maintenance-requests"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { decision, reviewNotes } = reviewMaintenanceRequestSchema.parse(await request.json())

  try {
    const updated = await reviewMaintenanceRequest(orgId, user.id, id, decision, reviewNotes)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't review request"
    return NextResponse.json({ error: message }, { status: message === "Maintenance request not found" ? 404 : 400 })
  }
})
