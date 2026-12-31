import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { releaseDeclaration, CustomsDeclarationError } from "@/lib/customs-declarations"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  try {
    return NextResponse.json(await releaseDeclaration(orgId, user.id, id))
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
