import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { searchMarketplaceListings } from "@/lib/community-db"

// Cross-tenant read — every other org's *published, non-PRIVATE*
// MarketplaceListing. searchMarketplaceListings() hardcodes
// visibility != PRIVATE, so there is no where clause here that could ever
// leak a private listing.
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)

  const listings = await searchMarketplaceListings({
    q: searchParams.get("q")?.trim() || undefined,
    excludeOrgId: orgId,
    take: 100,
  })

  return NextResponse.json({ listings })
})
