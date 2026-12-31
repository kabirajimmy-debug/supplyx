import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { acceptPublicTransportQuote, TransportJobError } from "@/lib/transport"

type Params = { params: Promise<{ id: string; quoteId: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: jobId, quoteId } = await params

  try {
    const result = await acceptPublicTransportQuote(orgId, user.id, jobId, quoteId)
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof TransportJobError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
