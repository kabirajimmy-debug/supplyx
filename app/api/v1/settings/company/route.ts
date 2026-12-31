import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { companyProfileSchema } from "@/lib/validations/organization"

export const GET = withApiErrors(async () => {
  const { org } = await requireApiSession()
  return NextResponse.json(org)
})

export const PATCH = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org: before } = await requireApiSession()
  const body = await request.json()
  const data = companyProfileSchema.parse(body)

  const org = await tenantDb(orgId).organization.update({
    where: { id: orgId },
    data: {
      name: data.name,
      address: data.address || null,
      country: data.country || null,
      phone: data.phone || null,
      email: data.email || null,
      taxId: data.taxId || null,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Organization", entityId: orgId, before, after: org })

  return NextResponse.json(org)
})
