import { NextRequest, NextResponse } from "next/server"
import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { taxRateSchema } from "@/lib/validations/commerce"
import { PERMISSIONS } from "@/lib/rbac"

type Params = { params: Promise<{ id: string }> }

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)
  const { id } = await params
  const data = taxRateSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.taxRate.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
  if (data.isDefault) await db.taxRate.updateMany({ where: { type: data.type, isDefault: true, id: { not: id } }, data: { isDefault: false } })
  const taxRate = await db.taxRate.update({
    where: { id },
    data: {
      name: data.name,
      country: data.country || null,
      type: data.type,
      ratePercent: data.ratePercent,
      isDefault: data.isDefault ?? false,
      active: data.active ?? true,
    },
  })
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "TaxRate", entityId: id, before, after: taxRate })
  return NextResponse.json(taxRate)
})

/** Tax rates are copied onto document lines as percentages, so deleting one never changes past documents. */
export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)
  const { id } = await params
  const db = tenantDb(orgId)
  const before = await db.taxRate.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
  await db.taxRate.delete({ where: { id } })
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "TaxRate", entityId: id, before })
  return NextResponse.json({ ok: true })
})
