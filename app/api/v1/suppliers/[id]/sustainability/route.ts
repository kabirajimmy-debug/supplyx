import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { getSupplierSustainabilityView, sendSustainabilityRequest, SustainabilityError } from "@/lib/sustainability"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  try {
    const view = await getSupplierSustainabilityView(orgId, id)
    return NextResponse.json(view)
  } catch (error) {
    if (error instanceof SustainabilityError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})

/** Sends a new questionnaire request to a private (non-platform) supplier — a no-op guard against sending to a linked platform org, which has its own self-maintained profile instead. */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  try {
    const request = await sendSustainabilityRequest(orgId, user.id, id)
    return NextResponse.json(request, { status: 201 })
  } catch (error) {
    if (error instanceof SustainabilityError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
