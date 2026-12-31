import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { hsCodeSchema } from "@/lib/validations/logistics"
import { normalizeHsCode } from "@/lib/hs-codes"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const hsCodes = await tenantDb(orgId).hsCode.findMany({ orderBy: { code: "asc" } })
  return NextResponse.json({ hsCodes })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const parsed = hsCodeSchema.parse(await request.json())
  const data = { ...parsed, code: normalizeHsCode(parsed.code) }

  const db = tenantDb(orgId)
  const existing = await db.hsCode.findFirst({ where: { code: data.code } })
  if (existing) return NextResponse.json({ error: `HS code ${data.code} already exists` }, { status: 409 })

  const hsCode = await db.hsCode.create({
    data: {
      orgId,
      code: data.code,
      description: data.description,
      dutyRatePercent: data.dutyRatePercent,
      vatRatePercent: data.vatRatePercent,
      exciseRatePercent: data.exciseRatePercent,
      requiredPermits: data.requiredPermits || null,
      importRestrictions: data.importRestrictions || null,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "HsCode", entityId: hsCode.id, after: hsCode })
  return NextResponse.json(hsCode, { status: 201 })
})
