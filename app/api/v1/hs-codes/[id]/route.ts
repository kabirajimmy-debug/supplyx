import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { hsCodeSchema } from "@/lib/validations/logistics"
import { normalizeHsCode } from "@/lib/hs-codes"

type Params = { params: Promise<{ id: string }> }

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = hsCodeSchema.partial().parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.hsCode.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "HS code not found" }, { status: 404 })

  const hsCode = await db.hsCode.update({
    where: { id },
    data: {
      ...(data.code !== undefined && { code: normalizeHsCode(data.code) }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.dutyRatePercent !== undefined && { dutyRatePercent: data.dutyRatePercent }),
      ...(data.vatRatePercent !== undefined && { vatRatePercent: data.vatRatePercent }),
      ...(data.exciseRatePercent !== undefined && { exciseRatePercent: data.exciseRatePercent }),
      ...(data.requiredPermits !== undefined && { requiredPermits: data.requiredPermits || null }),
      ...(data.importRestrictions !== undefined && { importRestrictions: data.importRestrictions || null }),
    },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "HsCode", entityId: id, before, after: hsCode })
  return NextResponse.json(hsCode)
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const before = await db.hsCode.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "HS code not found" }, { status: 404 })

  await db.hsCode.delete({ where: { id } })
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "HsCode", entityId: id, before })
  return NextResponse.json({ success: true })
})
