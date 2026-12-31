import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { shipmentSchema } from "@/lib/validations/logistics"
import { emitUsageEvent } from "@/lib/billing"
import { nextShipmentReference } from "@/lib/shipments"
import { enrichProductFromLine } from "@/lib/products"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status") ?? undefined

  const db = tenantDb(orgId)
  const shipments = await db.shipment.findMany({
    where: status ? { status: status as never } : {},
    orderBy: { createdAt: "desc" },
    include: { po: { select: { poNumber: true, supplier: { select: { name: true } } } }, containers: true, carrier: { select: { id: true, name: true } } },
  })
  return NextResponse.json({ shipments })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = shipmentSchema.parse(body)

  const db = tenantDb(orgId)
  const shipment = await db.shipment.create({
    data: {
      orgId,
      referenceNumber: await nextShipmentReference(orgId),
      poId: data.poId || null,
      carrierId: data.carrierId || null,
      freightForwarderId: data.freightForwarderId || null,
      mode: data.mode,
      shipmentType: data.shipmentType || null,
      priority: data.priority,
      customerName: data.customerName || null,
      bookingReference: data.bookingReference || null,
      incoterm: data.incoterm || null,
      incotermLocation: data.incotermLocation || null,
      originPort: data.originPort,
      destPort: data.destPort,
      etd: data.etd ? new Date(data.etd) : null,
      eta: data.eta ? new Date(data.eta) : null,
      trackingRef: data.trackingRef,
      originCountry: data.originCountry || null,
      originCity: data.originCity || null,
      originFacility: data.originFacility || null,
      originAddress: data.originAddress || null,
      originLat: data.originLat,
      originLng: data.originLng,
      destCountry: data.destCountry || null,
      destCity: data.destCity || null,
      destFacility: data.destFacility || null,
      destAddress: data.destAddress || null,
      destLat: data.destLat,
      destLng: data.destLng,
      customsDeclarationNumber: data.customsDeclarationNumber || null,
      customsRegime: data.customsRegime || null,
      customsStatus: data.customsStatus || null,
      customsOffice: data.customsOffice || null,
      customsProcedureCode: data.customsProcedureCode || null,
      customsReleaseNumber: data.customsReleaseNumber || null,
      customsBroker: data.customsBroker || null,
      customsClearanceDate: data.customsClearanceDate ? new Date(data.customsClearanceDate) : null,
      masterBlNumber: data.masterBlNumber || null,
      houseBlNumber: data.houseBlNumber || null,
      exchangeRate: data.exchangeRate,
      dutiesAmount: data.dutiesAmount,
      taxesAmount: data.taxesAmount,
      status: "PLANNED",
      containers: {
        create: data.containers.map((c) => ({
          containerNo: c.containerNo,
          sealNo: c.sealNo || null,
          containerType: c.containerType || null,
          containerSize: c.containerSize || null,
          grossWeightKg: c.grossWeightKg,
          tareWeightKg: c.tareWeightKg,
          vgmKg: c.vgmKg,
          loadingDate: c.loadingDate ? new Date(c.loadingDate) : null,
          status: c.status || null,
          condition: c.condition || null,
          temperatureC: c.temperatureC,
          currentLocation: c.currentLocation || null,
        })),
      },
      cargoLines: {
        create: data.cargoLines.map((c) => ({
          productId: c.productId || null,
          poLineId: c.poLineId || null,
          description: c.description,
          qty: c.qty,
          unit: c.unit,
          grossWeightKg: c.grossWeightKg,
          netWeightKg: c.netWeightKg,
          volumeCbm: c.volumeCbm,
          hsCode: c.hsCode || null,
          hsDescription: c.hsDescription || null,
          dutyRatePercent: c.dutyRatePercent,
          vatRatePercent: c.vatRatePercent,
          exciseRatePercent: c.exciseRatePercent,
          requiredPermits: c.requiredPermits || null,
          importRestrictions: c.importRestrictions || null,
          countryOfOrigin: c.countryOfOrigin || null,
          packageType: c.packageType || null,
          numberOfPackages: c.numberOfPackages,
          dangerousGoods: c.dangerousGoods,
        })),
      },
      milestones: { create: [{ status: "PLANNED", note: "Shipment created", recordedById: user.id }] },
    },
    include: { containers: true, cargoLines: true, milestones: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Shipment", entityId: shipment.id, after: shipment })
  await emitUsageEvent(orgId, "shipment_created", shipment.id)

  await Promise.all(
    data.cargoLines
      .filter((c) => c.productId)
      .map((c) => enrichProductFromLine(orgId, c.productId!, { hsCode: c.hsCode, countryOfOrigin: c.countryOfOrigin, weightKg: c.netWeightKg, uom: c.unit }))
  )

  return NextResponse.json(shipment, { status: 201 })
})
