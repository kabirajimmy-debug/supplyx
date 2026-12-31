import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { getDeclaration, updateDeclaration, deleteDeclaration, CustomsDeclarationError } from "@/lib/customs-declarations"
import { customsDeclarationUpdateSchema } from "@/lib/validations/customs"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  try {
    const declaration = await getDeclaration(orgId, id)
    return NextResponse.json(declaration)
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})

export const PUT = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()

  try {
    const data = customsDeclarationUpdateSchema.parse(body)
    const declaration = await updateDeclaration(orgId, user.id, id, data)
    return NextResponse.json(declaration)
  } catch (error) {
    if (error instanceof CustomsDeclarationError) {
      const payload: Record<string, unknown> = { error: error.message }
      if (error.status === 409) payload.code = "DECLARATION_LOCKED"
      return NextResponse.json(payload, { status: error.status })
    }
    throw error
  }
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  try {
    await deleteDeclaration(orgId, user.id, id)
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
