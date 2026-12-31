import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string; lineId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId, lineId } = await params

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const line = await db.shipmentCargoLine.findFirst({ where: { id: lineId, shipmentId } })
  if (!line) return NextResponse.json({ error: "Cargo line not found" }, { status: 404 })

  await db.shipmentCargoLine.delete({ where: { id: lineId } })
  await logAudit({ orgId, userId: user.id, action: "delete_cargo_line", entityType: "Shipment", entityId: shipmentId, before: line })
  return NextResponse.json({ ok: true })
})
