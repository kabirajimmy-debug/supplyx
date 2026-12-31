import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { getDeclarationVersions, CustomsDeclarationError } from "@/lib/customs-declarations"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  try {
    const versions = await getDeclarationVersions(orgId, id)
    return NextResponse.json({ versions })
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
