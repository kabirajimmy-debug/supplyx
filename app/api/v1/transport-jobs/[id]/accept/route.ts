import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { acceptTransportQuote, TransportJobError } from "@/lib/transport"

type Params = { params: Promise<{ id: string }> }
const bodySchema = z.object({ quoteId: z.string().min(1) })

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { quoteId } = bodySchema.parse(await request.json())

  try {
    const job = await acceptTransportQuote(orgId, user.id, id, quoteId)
    return NextResponse.json(job)
  } catch (error) {
    if (error instanceof TransportJobError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
