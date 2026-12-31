import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string; eventId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId, eventId } = await params

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const event = await db.portOperationEvent.findFirst({ where: { id: eventId, shipmentId } })
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 })

  await db.portOperationEvent.delete({ where: { id: eventId } })
  await logAudit({ orgId, userId: user.id, action: "delete_port_event", entityType: "Shipment", entityId: shipmentId, before: event })
  return NextResponse.json({ ok: true })
})
