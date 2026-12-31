import { NextRequest, NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { transportQuoteSchema } from "@/lib/validations/transport"
import { submitTransportQuote } from "@/lib/transport"

type Params = { params: Promise<{ id: string }> }

export const POST = withCarrierApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, carrierId, user } = await requireCarrierSession()
  const { id: jobId } = await params
  const data = transportQuoteSchema.parse(await request.json())

  try {
    const quote = await submitTransportQuote(orgId, user.id, carrierId, jobId, data)
    return NextResponse.json(quote, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't submit quote"
    return NextResponse.json({ error: message }, { status: message.includes("not found") ? 404 : 400 })
  }
})
