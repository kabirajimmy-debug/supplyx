import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { equipmentInspectionSchema } from "@/lib/validations/equipment-inspections"
import { createEquipmentInspection } from "@/lib/equipment-inspections"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const equipmentId = searchParams.get("equipmentId") ?? undefined

  const db = tenantDb(orgId)
  const inspections = await db.equipmentInspection.findMany({
    where: equipmentId ? { equipmentId } : {},
    orderBy: { createdAt: "desc" },
    include: { equipment: { select: { name: true, assetNumber: true } }, inspectedBy: { select: { name: true } } },
  })
  return NextResponse.json({ inspections })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = equipmentInspectionSchema.parse(await request.json())

  try {
    const inspection = await createEquipmentInspection(orgId, user.id, data)
    return NextResponse.json(inspection, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't record inspection"
    return NextResponse.json({ error: message }, { status: message === "Equipment not found" ? 404 : 400 })
  }
})
