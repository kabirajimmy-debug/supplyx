import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { assignVendorSchema } from "@/lib/validations/vendors"
import { assignVendorToWorkOrder } from "@/lib/vendors"

type Params = { params: Promise<{ id: string }> }

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = assignVendorSchema.parse(await request.json())

  try {
    const updated = await assignVendorToWorkOrder(orgId, user.id, id, data)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't update costs"
    return NextResponse.json({ error: message }, { status: message === "Work order not found" ? 404 : 400 })
  }
})
