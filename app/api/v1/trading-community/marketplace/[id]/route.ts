import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { getCommunityListing } from "@/lib/community-db"

export const GET = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  await requireApiSession()
  const { id } = await params

  const listing = await getCommunityListing(id)
  if (!listing) throw new ApiAuthError("Listing not found", 404)

  return NextResponse.json(listing)
})
