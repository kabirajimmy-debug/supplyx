import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, requireAiEntitlement, withApiErrors } from "@/lib/api-auth"
import { extractQuoteFromText } from "@/lib/ai/quote-extraction"
import { isAiConfigured } from "@/lib/ai/client"

const bodySchema = z.object({ text: z.string().min(1).max(20_000) })

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  requireAiEntitlement(org)

  if (!isAiConfigured()) {
    return NextResponse.json({ error: "Quote extraction isn't configured yet (missing GEMINI_API_KEY)." }, { status: 503 })
  }

  const { text } = bodySchema.parse(await request.json())
  const extracted = await extractQuoteFromText(orgId, user.id, text)
  return NextResponse.json({ extracted })
})
