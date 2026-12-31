import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string; legId: string }> }

const legUpdateSchema = z.object({
  status: z.enum(["PLANNED", "IN_TRANSIT", "COMPLETE"]).optional(),
  atd: z.string().optional().or(z.literal("")),
  ata: z.string().optional().or(z.literal("")),
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId, legId } = await params
  const data = legUpdateSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const before = await db.shipmentLeg.findFirst({ where: { id: legId, shipmentId } })
  if (!before) return NextResponse.json({ error: "Leg not found" }, { status: 404 })

  const leg = await db.shipmentLeg.update({
    where: { id: legId },
    data: {
      ...(data.status !== undefined && { status: data.status }),
      ...(data.atd !== undefined && { atd: data.atd ? new Date(data.atd) : null }),
      ...(data.ata !== undefined && { ata: data.ata ? new Date(data.ata) : null }),
    },
    include: { carrier: { select: { id: true, name: true } } },
  })

  await logAudit({ orgId, userId: user.id, action: "update_leg", entityType: "Shipment", entityId: shipmentId, before, after: leg })
  return NextResponse.json(leg)
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId, legId } = await params

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const leg = await db.shipmentLeg.findFirst({ where: { id: legId, shipmentId } })
  if (!leg) return NextResponse.json({ error: "Leg not found" }, { status: 404 })

  await db.shipmentLeg.delete({ where: { id: legId } })
  await logAudit({ orgId, userId: user.id, action: "delete_leg", entityType: "Shipment", entityId: shipmentId, before: leg })
  return NextResponse.json({ ok: true })
})
