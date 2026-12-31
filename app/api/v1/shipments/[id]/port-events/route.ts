import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { portOperationEventSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId } = await params
  const data = portOperationEventSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const event = await db.portOperationEvent.create({
    data: {
      shipmentId,
      eventType: data.eventType,
      location: data.location || null,
      referenceNumber: data.referenceNumber || null,
      notes: data.notes || null,
      recordedById: user.id,
    },
    include: { recordedBy: { select: { name: true } } },
  })

  await logAudit({ orgId, userId: user.id, action: "add_port_event", entityType: "Shipment", entityId: shipmentId, after: event })
  return NextResponse.json(event, { status: 201 })
})
