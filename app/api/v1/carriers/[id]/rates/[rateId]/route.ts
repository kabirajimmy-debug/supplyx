import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string; rateId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: carrierId, rateId } = await params

  const db = tenantDb(orgId)
  const carrier = await db.carrier.findUnique({ where: { id: carrierId } })
  if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })

  const rate = await db.carrierRate.findFirst({ where: { id: rateId, carrierId } })
  if (!rate) return NextResponse.json({ error: "Rate not found" }, { status: 404 })

  await db.carrierRate.delete({ where: { id: rateId } })
  await logAudit({ orgId, userId: user.id, action: "delete_rate", entityType: "Carrier", entityId: carrierId, before: rate })
  return NextResponse.json({ ok: true })
})
