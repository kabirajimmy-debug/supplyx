import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { carrierSchema } from "@/lib/validations/logistics"
import { computeCarrierPerformance } from "@/lib/carriers"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const carrier = await db.carrier.findUnique({
    where: { id },
    include: {
      shipments: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, status: true, originPort: true, destPort: true, po: { select: { poNumber: true } } },
      },
      users: { select: { id: true, name: true, email: true, status: true } },
      contacts: { orderBy: { isPrimary: "desc" } },
      documents: { orderBy: { createdAt: "desc" } },
      rates: { orderBy: { createdAt: "desc" } },
    },
  })

  if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })

  const performance = await computeCarrierPerformance(orgId, id)
  return NextResponse.json({ ...carrier, performance })
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = carrierSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.carrier.findUnique({ where: { id }, include: { contacts: true } })
  if (!before) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })

  const carrier = await db.carrier.update({
    where: { id },
    data: {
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
        deleteMany: {},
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

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Carrier", entityId: id, before, after: carrier })
  return NextResponse.json(carrier)
})
