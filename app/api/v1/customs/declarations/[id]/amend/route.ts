import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { amendDeclaration, CustomsDeclarationError } from "@/lib/customs-declarations"
import { amendDeclarationSchema } from "@/lib/validations/customs"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  try {
    const { amendmentReason } = amendDeclarationSchema.parse(body)
    const forked = await amendDeclaration(orgId, user.id, id, amendmentReason)
    return NextResponse.json(forked, { status: 201 })
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
