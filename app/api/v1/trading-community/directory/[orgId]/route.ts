import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { getPublishedTradingProfile } from "@/lib/community-db"

export const GET = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ orgId: string }> }) => {
  await requireApiSession()
  const { orgId } = await params

  const profile = await getPublishedTradingProfile(orgId)
  if (!profile) throw new ApiAuthError("Company not found", 404)

  return NextResponse.json(profile)
})
