import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { warehouseSchema } from "@/lib/validations/warehouse"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const warehouse = await db.warehouse.findUnique({
    where: { id },
    include: { zones: { include: { bins: true } }, contacts: { orderBy: { isPrimary: "desc" } } },
  })
  if (!warehouse) return NextResponse.json({ error: "Warehouse not found" }, { status: 404 })

  const stockByProduct = await db.inventoryTransaction.groupBy({
    by: ["productId"],
    where: { warehouseId: id },
    _sum: { qty: true },
  })

  const productIds = stockByProduct.map((s) => s.productId)
  const products = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, sku: true, name: true, uom: true } })
  const productMap = new Map(products.map((p) => [p.id, p]))

  const stock = stockByProduct
    .map((s) => ({ product: productMap.get(s.productId), qty: Number(s._sum.qty ?? 0) }))
    .filter((s) => s.product && s.qty !== 0)

  return NextResponse.json({ ...warehouse, stock })
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = warehouseSchema.partial().parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.warehouse.findUnique({ where: { id }, include: { contacts: true } })
  if (!before) return NextResponse.json({ error: "Warehouse not found" }, { status: 404 })

  const warehouse = await db.warehouse.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.warehouseCode !== undefined && { warehouseCode: data.warehouseCode || null }),
      ...(data.type !== undefined && { type: data.type || null }),
      ...(data.description !== undefined && { description: data.description || null }),
      ...(data.status !== undefined && { status: data.status }),

      ...(data.address !== undefined && { address: data.address || null }),
      ...(data.addressLine2 !== undefined && { addressLine2: data.addressLine2 || null }),
      ...(data.country !== undefined && { country: data.country || null }),
      ...(data.stateProvince !== undefined && { stateProvince: data.stateProvince || null }),
      ...(data.city !== undefined && { city: data.city || null }),
      ...(data.postalCode !== undefined && { postalCode: data.postalCode || null }),
      ...(data.latitude !== undefined && { latitude: data.latitude }),
      ...(data.longitude !== undefined && { longitude: data.longitude }),
      ...(data.timezone !== undefined && { timezone: data.timezone || null }),

      ...(data.totalCapacity !== undefined && { totalCapacity: data.totalCapacity }),
      ...(data.capacityUnit !== undefined && { capacityUnit: data.capacityUnit || null }),
      ...(data.floorAreaSqm !== undefined && { floorAreaSqm: data.floorAreaSqm }),
      ...(data.maxWeightCapacityTonnes !== undefined && { maxWeightCapacityTonnes: data.maxWeightCapacityTonnes }),
      ...(data.loadingDocks !== undefined && { loadingDocks: data.loadingDocks }),
      ...(data.storageLocations !== undefined && { storageLocations: data.storageLocations }),
      ...(data.storageCapabilities !== undefined && { storageCapabilities: data.storageCapabilities }),

      ...(data.is24x7 !== undefined && { is24x7: data.is24x7 }),
      ...(data.operatingHoursNote !== undefined && { operatingHoursNote: data.operatingHoursNote || null }),
      ...(data.receivingHours !== undefined && { receivingHours: data.receivingHours || null }),
      ...(data.dispatchHours !== undefined && { dispatchHours: data.dispatchHours || null }),
      ...(data.appointmentRequired !== undefined && { appointmentRequired: data.appointmentRequired }),

      ...(data.transportAccess !== undefined && { transportAccess: data.transportAccess }),
      ...(data.vehicleAccess !== undefined && { vehicleAccess: data.vehicleAccess }),
      ...(data.loadingEquipment !== undefined && { loadingEquipment: data.loadingEquipment }),

      ...(data.isBonded !== undefined && { isBonded: data.isBonded }),
      ...(data.isCustomsControlled !== undefined && { isCustomsControlled: data.isCustomsControlled }),
      ...(data.isFreeTradeZone !== undefined && { isFreeTradeZone: data.isFreeTradeZone }),
      ...(data.customsRegistrationNumber !== undefined && { customsRegistrationNumber: data.customsRegistrationNumber || null }),
      ...(data.bondLicenseNumber !== undefined && { bondLicenseNumber: data.bondLicenseNumber || null }),
      ...(data.nearestPort !== undefined && { nearestPort: data.nearestPort || null }),
      ...(data.nearestAirport !== undefined && { nearestAirport: data.nearestAirport || null }),
      ...(data.nearestBorderCrossing !== undefined && { nearestBorderCrossing: data.nearestBorderCrossing || null }),

      ...(data.certifications !== undefined && { certifications: data.certifications }),
      ...(data.securityFeatures !== undefined && { securityFeatures: data.securityFeatures }),

      ...(data.allowNegativeInventory !== undefined && { allowNegativeInventory: data.allowNegativeInventory }),
      ...(data.enableBinLocations !== undefined && { enableBinLocations: data.enableBinLocations }),
      ...(data.enableBatchTracking !== undefined && { enableBatchTracking: data.enableBatchTracking }),
      ...(data.enableSerialTracking !== undefined && { enableSerialTracking: data.enableSerialTracking }),
      ...(data.enableExpiryTracking !== undefined && { enableExpiryTracking: data.enableExpiryTracking }),
      ...(data.enableCycleCounting !== undefined && { enableCycleCounting: data.enableCycleCounting }),
      ...(data.defaultReorderMethod !== undefined && { defaultReorderMethod: data.defaultReorderMethod }),

      ...(data.contacts !== undefined && {
        contacts: {
          deleteMany: {},
          create: data.contacts.map((c) => ({
            name: c.name,
            title: c.title || null,
            email: c.email || null,
            phone: c.phone || null,
            isPrimary: c.isPrimary ?? false,
            isEmergency: c.isEmergency ?? false,
          })),
        },
      }),
    },
    include: { zones: { include: { bins: true } }, contacts: true },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Warehouse", entityId: id, before, after: warehouse })
  return NextResponse.json(warehouse)
})
