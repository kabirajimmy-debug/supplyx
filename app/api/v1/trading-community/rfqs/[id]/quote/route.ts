import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { submitCommunityQuotation, TradingCommunityError } from "@/lib/trading-community"

const quoteSchema = z.object({
  currency: z.string().min(1),
  validUntil: z.string().optional().or(z.literal("")),
  lines: z
    .array(
      z.object({
        rfqLineId: z.string().min(1),
        unitPrice: z.number().nonnegative(),
        leadTimeDays: z.number().int().nonnegative().optional(),
        moq: z.number().int().nonnegative().optional(),
      })
    )
    .min(1, "Quote at least one line"),
})

export const POST = withApiErrors(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiSession()
  const { id: rfqId } = await params
  const data = quoteSchema.parse(await request.json())

  try {
    const quotation = await submitCommunityQuotation({
      rfqId,
      respondingOrgId: orgId,
      currency: data.currency,
      validUntil: data.validUntil ? new Date(data.validUntil) : null,
      lines: data.lines,
    })
    return NextResponse.json(quotation, { status: 201 })
  } catch (error) {
    if (error instanceof TradingCommunityError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
