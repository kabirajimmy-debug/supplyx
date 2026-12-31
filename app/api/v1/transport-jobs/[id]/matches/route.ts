import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { computeTransportJobMatches, TransportJobError } from "@/lib/transport"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  try {
    const matches = await computeTransportJobMatches(orgId, id)
    return NextResponse.json({ matches })
  } catch (error) {
    if (error instanceof TransportJobError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
