import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { equipmentSchema, equipmentStatusSchema } from "@/lib/validations/maintenance"
import { updateEquipment } from "@/lib/maintenance"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const equipment = await tenantDb(orgId).equipment.findUnique({
    where: { id },
    include: {
      workCenter: { select: { name: true } },
      workOrders: {
        orderBy: { createdAt: "desc" },
        include: {
          technician: { select: { name: true } },
          partsUsed: { include: { product: { select: { name: true, sku: true, cost: true } } } },
          laborEntries: true,
        },
      },
      downtimeLogs: { orderBy: { startedAt: "desc" } },
    },
  })

  if (!equipment) return NextResponse.json({ error: "Equipment not found" }, { status: 404 })
  return NextResponse.json(equipment)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()

  // Two update shapes share this endpoint: a full edit (equipmentSchema) or
  // a quick status-only change (equipmentStatusSchema) from the detail page.
  // Parsing happens outside the try/catch below so a ZodError still reaches
  // withApiErrors's centralized 400 handling instead of being re-wrapped here.
  const isStatusOnly = Object.keys(body).length === 1 && "status" in body
  const updateData = isStatusOnly
    ? equipmentStatusSchema.parse(body)
    : (() => {
        const data = equipmentSchema.parse(body)
        return {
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
        }
      })()

  try {
    const updated = await updateEquipment(orgId, user.id, id, updateData)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't update equipment"
    const status = message === "Equipment not found" ? 404 : 400
    return NextResponse.json({ error: message }, { status })
  }
})
