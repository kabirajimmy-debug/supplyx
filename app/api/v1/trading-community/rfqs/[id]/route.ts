import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { getCommunityRfq } from "@/lib/community-db"

export const GET = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  await requireApiSession()
  const { id } = await params

  const rfq = await getCommunityRfq(id)
  if (!rfq) throw new ApiAuthError("RFQ not found", 404)

  return NextResponse.json(rfq)
})
