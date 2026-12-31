import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { carrierSchema } from "@/lib/validations/logistics"
import { nextCarrierCode } from "@/lib/carriers"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const carriers = await db.carrier.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { shipments: true, users: true, documents: true } } },
  })
  return NextResponse.json({ carriers })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = carrierSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const carrierCode = await nextCarrierCode(orgId, data.country)
  const carrier = await db.carrier.create({
    data: {
      orgId,
      carrierCode,
      name: data.name,
      tradingName: data.tradingName || null,
      carrierType: data.carrierType || null,
      scacCode: data.scacCode || null,
      taxId: data.taxId || null,
      status: data.status,
      contactName: data.contactName || null,
      contactEmail: data.contactEmail || null,
      contactPhone: data.contactPhone || null,
      website: data.website || null,
      emergencyPhone: data.emergencyPhone || null,
      country: data.country || null,
      city: data.city || null,
      physicalAddress: data.physicalAddress || null,
      postalAddress: data.postalAddress || null,
      latitude: data.latitude,
      longitude: data.longitude,
      operatingRegions: data.operatingRegions,
      transportModes: data.transportModes,
      vehicleTypes: data.vehicleTypes,
      numberOfVehicles: data.numberOfVehicles,
      maxCapacityTonnes: data.maxCapacityTonnes,
      cargoTypesAccepted: data.cargoTypesAccepted,
      dangerousGoods: data.dangerousGoods,
      refrigerated: data.refrigerated,
      oversizedCargo: data.oversizedCargo,
      crossBorder: data.crossBorder,
      gpsTrackingCapability: data.gpsTrackingCapability,
      defaultCurrency: data.defaultCurrency || null,
      paymentTerms: data.paymentTerms || null,
      creditTerms: data.creditTerms || null,
      bankName: data.bankName || null,
      bankAccountName: data.bankAccountName || null,
      bankAccountNumber: data.bankAccountNumber || null,
      contacts: {
        create: data.contacts.map((c) => ({
          name: c.name,
          title: c.title || null,
          email: c.email || null,
          phone: c.phone || null,
          isPrimary: c.isPrimary,
          isEmergency: c.isEmergency,
        })),
      },
    },
    include: { contacts: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Carrier", entityId: carrier.id, after: carrier })
  return NextResponse.json(carrier, { status: 201 })
})
