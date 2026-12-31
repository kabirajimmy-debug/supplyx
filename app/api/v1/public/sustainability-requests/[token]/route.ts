import { NextRequest, NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { getPublicSustainabilityRequest, submitPublicSustainabilityResponse, SustainabilityError } from "@/lib/sustainability"
import { sustainabilityDataSchema } from "@/lib/validations/sustainability"

type Params = { params: Promise<{ token: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { token } = await params
  const request = await getPublicSustainabilityRequest(token)
  if (!request) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(request)
})

/** No requireApiSession() — anyone with the request link can submit for that one supplier. See submitPublicSustainabilityResponse(). */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { token } = await params
  const data = sustainabilityDataSchema.parse(await request.json())

  try {
    const updated = await submitPublicSustainabilityResponse(token, data)
    return NextResponse.json(updated)
  } catch (error) {
    if (error instanceof SustainabilityError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
