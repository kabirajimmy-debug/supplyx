import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { marketplaceListingSchema } from "@/lib/validations/trading-community"
import { publishMarketplaceListing, TradingCommunityError } from "@/lib/trading-community"

// A org's own MarketplaceListings — always read/written through
// tenantDb(orgId), never community-db.ts (that's for reading *other* orgs'
// published listings).
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const listings = await tenantDb(orgId).marketplaceListing.findMany({
    where: {},
    include: { product: { select: { id: true, name: true, sku: true, uom: true } } },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json({ listings })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = marketplaceListingSchema.parse(await request.json())

  try {
    const listing = await publishMarketplaceListing(orgId, user.id, data)
    return NextResponse.json(listing, { status: 201 })
  } catch (error) {
    if (error instanceof TradingCommunityError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
