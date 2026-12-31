import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { equipmentSchema } from "@/lib/validations/maintenance"
import { nextAssetNumber } from "@/lib/maintenance"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const equipment = await db.equipment.findMany({
    orderBy: { createdAt: "asc" },
    include: { workCenter: { select: { name: true } }, _count: { select: { workOrders: true } } },
  })
  return NextResponse.json({ equipment })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = equipmentSchema.parse(body)

  const db = tenantDb(orgId)
  const equipment = await db.equipment.create({
    data: {
      orgId,
      assetNumber: await nextAssetNumber(orgId),
      name: data.name,
      category: data.category || null,
      manufacturer: data.manufacturer || null,
      model: data.model || null,
      serialNumber: data.serialNumber || null,
      criticality: data.criticality,
      workCenterId: data.workCenterId || null,
      location: data.location || null,
      purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
      installationDate: data.installationDate ? new Date(data.installationDate) : null,
      warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry) : null,
      purchaseCost: data.purchaseCost,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Equipment", entityId: equipment.id, after: equipment })

  return NextResponse.json(equipment, { status: 201 })
})
