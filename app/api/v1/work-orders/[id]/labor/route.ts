import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { laborEntrySchema } from "@/lib/validations/labor"
import { createLaborEntry } from "@/lib/labor"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: workOrderId } = await params
  const data = laborEntrySchema.parse(await request.json())

  try {
    const entry = await createLaborEntry(orgId, user.id, workOrderId, data)
    return NextResponse.json(entry, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't add labor entry"
    return NextResponse.json({ error: message }, { status: message === "Work order not found" ? 404 : 400 })
  }
})
