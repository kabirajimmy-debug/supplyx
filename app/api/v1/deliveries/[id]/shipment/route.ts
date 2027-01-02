import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { nextShipmentReference } from "@/lib/shipments"
import { deliveryShipmentSchema } from "@/lib/validations/delivery"

type Params = { params: Promise<{ id: string }> }

/** Create a shipment for this delivery, pre-filled from the warehouse and the customer, linked to the sales order. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { mode } = deliveryShipmentSchema.parse(await request.json().catch(() => ({})))
  const db = tenantDb(orgId)
  const note = await db.deliveryNote.findUnique({
    where: { id },
    include: { warehouse: true, customer: true, salesOrder: { select: { id: true, orderNumber: true, incoterm: true, incotermLocation: true } } },
  })
  if (!note) return NextResponse.json({ error: "Delivery note not found" }, { status: 404 })
  if (note.status === "CANCELLED") return NextResponse.json({ error: "This delivery was cancelled" }, { status: 400 })

  const originCountry = note.warehouse.country ?? null
  const destCountry = note.customer.country ?? null
  const domestic = !!originCountry && !!destCountry && originCountry.trim().toLowerCase() === destCountry.trim().toLowerCase()
  const shipment = await db.shipment.create({
    data: {
      orgId,
      referenceNumber: await nextShipmentReference(orgId),
      salesOrderId: note.salesOrderId,
      deliveryNoteId: note.id,
      shipmentType: domestic ? "DOMESTIC" : "EXPORT",
      customerName: note.customer.name,
      incoterm: note.salesOrder.incoterm,
      incotermLocation: note.salesOrder.incotermLocation,
      mode,
      originPort: note.warehouse.city || note.warehouse.name,
      destPort: note.customer.city || note.customer.country || "Customer",
      etd: note.dispatchedAt,
      trackingRef: note.trackingNumber,
      originCountry,
      originCity: note.warehouse.city,
      originFacility: note.warehouse.name,
      originAddress: note.warehouse.address,
      originLat: note.warehouse.latitude,
      originLng: note.warehouse.longitude,
      destCountry,
      destCity: note.customer.city,
      destAddress: note.deliveryAddress,
      destLat: note.customer.latitude,
      destLng: note.customer.longitude,
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Shipment", entityId: shipment.id, after: shipment })
  await invalidateTag(orgId, "shipments")
  await invalidateTag(orgId, "supply-network")
  return NextResponse.json(shipment, { status: 201 })
})
