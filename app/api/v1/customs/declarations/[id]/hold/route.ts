import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { holdDeclaration, CustomsDeclarationError } from "@/lib/customs-declarations"
import { holdDeclarationSchema } from "@/lib/validations/customs"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  try {
    const { holdReason } = holdDeclarationSchema.parse(body)
    return NextResponse.json(await holdDeclaration(orgId, user.id, id, holdReason))
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
