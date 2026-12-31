import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { shipmentLegSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId } = await params
  const data = shipmentLegSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  if (data.carrierId) {
    const carrier = await db.carrier.findUnique({ where: { id: data.carrierId } })
    if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })
  }

  const leg = await db.shipmentLeg.create({
    data: {
      shipmentId,
      legNumber: data.legNumber,
      mode: data.mode,
      fromLocation: data.fromLocation,
      toLocation: data.toLocation,
      carrierId: data.carrierId || null,
      vehicleRegistration: data.vehicleRegistration || null,
      driverName: data.driverName || null,
      vesselName: data.vesselName || null,
      voyageNumber: data.voyageNumber || null,
      flightNumber: data.flightNumber || null,
      status: data.status,
      etd: data.etd ? new Date(data.etd) : null,
      eta: data.eta ? new Date(data.eta) : null,
      atd: data.atd ? new Date(data.atd) : null,
      ata: data.ata ? new Date(data.ata) : null,
    },
    include: { carrier: { select: { id: true, name: true } } },
  })

  await logAudit({ orgId, userId: user.id, action: "add_leg", entityType: "Shipment", entityId: shipmentId, after: leg })
  return NextResponse.json(leg, { status: 201 })
})
