import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { submitDeclaration, runValidation, CustomsDeclarationError } from "@/lib/customs-declarations"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  try {
    const { items, canSubmit } = await runValidation(orgId, id)
    if (!canSubmit) {
      return NextResponse.json({ error: "Declaration has validation errors and cannot be submitted", items }, { status: 400 })
    }
    return NextResponse.json(await submitDeclaration(orgId, user.id, id))
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
