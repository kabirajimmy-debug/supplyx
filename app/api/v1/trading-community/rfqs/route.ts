import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { searchCommunityRfqs } from "@/lib/community-db"

// Cross-tenant read — every other org's *community-visible, open* RFQ.
// searchCommunityRfqs() hardcodes visibility != PRIVATE and status OPEN.
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)

  const rfqs = await searchCommunityRfqs({
    q: searchParams.get("q")?.trim() || undefined,
    excludeOrgId: orgId,
    take: 100,
  })

  return NextResponse.json({ rfqs })
})
