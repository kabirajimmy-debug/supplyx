import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { getOrganizationSustainabilityProfile, upsertOrganizationSustainabilityProfile } from "@/lib/sustainability"
import { organizationSustainabilityProfileSchema } from "@/lib/validations/sustainability"

// A org's own sustainability profile — always read/written through
// tenantDb(orgId) (inside lib/sustainability.ts), never a cross-tenant read.
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const profile = await getOrganizationSustainabilityProfile(orgId)
  return NextResponse.json(profile)
})

export const PUT = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = organizationSustainabilityProfileSchema.parse(await request.json())

  const profile = await upsertOrganizationSustainabilityProfile(orgId, user.id, data)
  return NextResponse.json(profile)
})
