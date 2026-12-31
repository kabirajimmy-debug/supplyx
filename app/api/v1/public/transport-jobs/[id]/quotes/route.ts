import { NextRequest, NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { publicTransportQuoteSchema } from "@/lib/validations/transport"
import { submitPublicTransportQuote, TransportJobError } from "@/lib/transport"

type Params = { params: Promise<{ id: string }> }

/**
 * No requireApiSession() — anyone with the job link can submit a quote. See
 * submitPublicTransportQuote(). Only TransportJobError (a known business
 * rule) is turned into a 4xx here — anything else re-throws so
 * withApiErrors() logs it and reports a real 500 instead of "Bad Request".
 */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params
  const data = publicTransportQuoteSchema.parse(await request.json())

  try {
    const quote = await submitPublicTransportQuote(id, data)
    return NextResponse.json(quote, { status: 201 })
  } catch (error) {
    if (error instanceof TransportJobError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
