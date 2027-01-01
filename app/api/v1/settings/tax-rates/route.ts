import { NextRequest, NextResponse } from "next/server"
import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { taxRateSchema } from "@/lib/validations/commerce"
import { PERMISSIONS } from "@/lib/rbac"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const taxRates = await tenantDb(orgId).taxRate.findMany({ orderBy: [{ type: "asc" }, { ratePercent: "asc" }] })
  return NextResponse.json({ taxRates })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)
  const data = taxRateSchema.parse(await request.json())
  const db = tenantDb(orgId)
  // Only one default per tax type.
  if (data.isDefault) await db.taxRate.updateMany({ where: { type: data.type, isDefault: true }, data: { isDefault: false } })
  const taxRate = await db.taxRate.create({
    data: {
      orgId,
      name: data.name,
      country: data.country || null,
      type: data.type,
      ratePercent: data.ratePercent,
      isDefault: data.isDefault ?? false,
      active: data.active ?? true,
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "TaxRate", entityId: taxRate.id, after: taxRate })
  return NextResponse.json(taxRate, { status: 201 })
})
