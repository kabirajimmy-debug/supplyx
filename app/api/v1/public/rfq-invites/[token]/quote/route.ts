import { NextRequest, NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { publicQuotationSchema } from "@/lib/validations/procurement"
import { submitPublicQuotation, RfqError } from "@/lib/rfqs"

type Params = { params: Promise<{ token: string }> }

/** No requireApiSession() — anyone with the invite link can submit a quote for that one supplier. See submitPublicQuotation(). */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { token } = await params
  const data = publicQuotationSchema.parse(await request.json())

  try {
    const quotation = await submitPublicQuotation(token, data)
    return NextResponse.json(quotation, { status: 201 })
  } catch (error) {
    if (error instanceof RfqError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
