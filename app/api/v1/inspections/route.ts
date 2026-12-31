import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { inspectionSchema } from "@/lib/validations/quality"
import { recordInspection } from "@/lib/quality"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const inspections = await db.inspection.findMany({
    orderBy: { createdAt: "desc" },
    include: { inspectedBy: { select: { name: true } }, nonConformances: true },
  })
  return NextResponse.json({ inspections })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = inspectionSchema.parse(body)

  const inspection = await recordInspection({
    orgId,
    userId: user.id,
    type: data.type,
    referenceType: data.referenceType,
    referenceId: data.referenceId,
    result: data.result,
    notes: data.notes,
    supplierId: data.supplierId || undefined,
    productId: data.productId || undefined,
    severity: data.severity,
  })

  return NextResponse.json(inspection, { status: 201 })
})
