import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { issueMaterialsForOrder, ManufacturingError } from "@/lib/manufacturing"
import { issueMaterialsSchema } from "@/lib/validations/manufacturing"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const detail = issueMaterialsSchema.parse(body)

  try {
    const updated = await issueMaterialsForOrder(orgId, user.id, id, detail)
    return NextResponse.json(updated)
  } catch (error) {
    if (error instanceof ManufacturingError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    throw error
  }
})
