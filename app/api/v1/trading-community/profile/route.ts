import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { tradingProfileSchema } from "@/lib/validations/trading-community"

// A org's own TradingProfile — always read/written through tenantDb(orgId),
// never community-db.ts (that's for reading *other* orgs' published rows).
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const profile = await tenantDb(orgId).tradingProfile.findUnique({ where: { orgId } })
  return NextResponse.json(profile)
})

export const PUT = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = tradingProfileSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.tradingProfile.findUnique({ where: { orgId } })

  const profile = await db.tradingProfile.upsert({
    where: { orgId },
    create: {
      orgId,
      displayName: data.displayName,
      tagline: data.tagline || null,
      companyType: data.companyType,
      countriesServed: data.countriesServed,
      tradeCapabilities: data.tradeCapabilities,
      certifications: data.certifications,
      yearsInBusiness: data.yearsInBusiness ?? null,
      isPublished: data.isPublished,
    },
    update: {
      displayName: data.displayName,
      tagline: data.tagline || null,
      companyType: data.companyType,
      countriesServed: data.countriesServed,
      tradeCapabilities: data.tradeCapabilities,
      certifications: data.certifications,
      yearsInBusiness: data.yearsInBusiness ?? null,
      isPublished: data.isPublished,
    },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: before ? "update" : "create",
    entityType: "TradingProfile",
    entityId: profile.id,
    before,
    after: profile,
  })

  return NextResponse.json(profile)
})
