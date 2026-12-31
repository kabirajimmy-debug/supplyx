import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { searchTradingProfiles } from "@/lib/community-db"

// Cross-tenant read — every other org's *published* TradingProfile.
// searchTradingProfiles() hardcodes isPublished: true, so there is no where
// clause here that could ever leak an unpublished profile.
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)

  const profiles = await searchTradingProfiles({
    q: searchParams.get("q")?.trim() || undefined,
    country: searchParams.get("country")?.trim() || undefined,
    companyType: searchParams.get("companyType")?.trim() || undefined,
    verifiedOnly: searchParams.get("verifiedOnly") === "true",
    excludeOrgId: orgId,
    take: 100,
  })

  return NextResponse.json({ profiles })
})
