import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { runValidation, markValidated, CustomsDeclarationError } from "@/lib/customs-declarations"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  try {
    const { items, canSubmit } = await runValidation(orgId, id)
    if (canSubmit) {
      const declaration = await markValidated(orgId, user.id, id)
      return NextResponse.json({ items, canSubmit, declaration })
    }
    return NextResponse.json({ items, canSubmit, declaration: null })
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
