import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { warehouseSchema } from "@/lib/validations/warehouse"
import { nextWarehouseCode } from "@/lib/warehouses"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const warehouses = await db.warehouse.findMany({
    orderBy: { createdAt: "asc" },
    include: { zones: { include: { bins: true } }, contacts: { orderBy: { isPrimary: "desc" } } },
  })
  return NextResponse.json({ warehouses })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = warehouseSchema.parse(body)

  const db = tenantDb(orgId)
  const warehouse = await db.warehouse.create({
    data: {
      orgId,
      name: data.name,
      warehouseCode: data.warehouseCode || (await nextWarehouseCode(orgId, data.country)),
      type: data.type || null,
      description: data.description || null,
      status: data.status ?? "ACTIVE",

      address: data.address || null,
      addressLine2: data.addressLine2 || null,
      country: data.country || null,
      stateProvince: data.stateProvince || null,
      city: data.city || null,
      postalCode: data.postalCode || null,
      latitude: data.latitude,
      longitude: data.longitude,
      timezone: data.timezone || null,

      totalCapacity: data.totalCapacity,
      capacityUnit: data.capacityUnit || null,
      floorAreaSqm: data.floorAreaSqm,
      maxWeightCapacityTonnes: data.maxWeightCapacityTonnes,
      loadingDocks: data.loadingDocks,
      storageLocations: data.storageLocations,
      storageCapabilities: data.storageCapabilities ?? [],

      is24x7: data.is24x7 ?? false,
      operatingHoursNote: data.operatingHoursNote || null,
      receivingHours: data.receivingHours || null,
      dispatchHours: data.dispatchHours || null,
      appointmentRequired: data.appointmentRequired ?? false,

      transportAccess: data.transportAccess ?? [],
      vehicleAccess: data.vehicleAccess ?? [],
      loadingEquipment: data.loadingEquipment ?? [],

      isBonded: data.isBonded ?? false,
      isCustomsControlled: data.isCustomsControlled ?? false,
      isFreeTradeZone: data.isFreeTradeZone ?? false,
      customsRegistrationNumber: data.customsRegistrationNumber || null,
      bondLicenseNumber: data.bondLicenseNumber || null,
      nearestPort: data.nearestPort || null,
      nearestAirport: data.nearestAirport || null,
      nearestBorderCrossing: data.nearestBorderCrossing || null,

      certifications: data.certifications ?? [],
      securityFeatures: data.securityFeatures ?? [],

      allowNegativeInventory: data.allowNegativeInventory ?? false,
      enableBinLocations: data.enableBinLocations ?? true,
      enableBatchTracking: data.enableBatchTracking ?? false,
      enableSerialTracking: data.enableSerialTracking ?? false,
      enableExpiryTracking: data.enableExpiryTracking ?? false,
      enableCycleCounting: data.enableCycleCounting ?? true,
      defaultReorderMethod: data.defaultReorderMethod ?? "MANUAL",

      contacts: data.contacts
        ? { create: data.contacts.map((c) => ({ name: c.name, title: c.title || null, email: c.email || null, phone: c.phone || null, isPrimary: c.isPrimary ?? false, isEmergency: c.isEmergency ?? false })) }
        : undefined,

      zones: {
        create: [
          { name: "Receiving", type: "receiving", bins: { create: [{ code: "RECV-01" }] } },
          { name: "Storage", type: "storage", bins: { create: [{ code: "STOR-01" }] } },
        ],
      },
    },
    include: { zones: { include: { bins: true } }, contacts: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Warehouse", entityId: warehouse.id, after: warehouse })

  return NextResponse.json(warehouse, { status: 201 })
})
