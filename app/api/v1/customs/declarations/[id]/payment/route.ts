import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { recordPayment, CustomsDeclarationError } from "@/lib/customs-declarations"
import { recordPaymentSchema } from "@/lib/validations/customs"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  try {
    const data = recordPaymentSchema.parse(body)
    return NextResponse.json(await recordPayment(orgId, user.id, id, data))
  } catch (error) {
    if (error instanceof CustomsDeclarationError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
