import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { cancelDeclaration, CustomsDeclarationError } from "@/lib/customs-declarations"
import { cancelDeclarationSchema } from "@/lib/validations/customs"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  try {
    const { cancelReason } = cancelDeclarationSchema.parse(body)
    return NextResponse.json(await cancelDeclaration(orgId, user.id, id, cancelReason))
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
