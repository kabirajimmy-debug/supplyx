import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const log = await db.downtimeLog.findUnique({ where: { id } })
  if (!log) return NextResponse.json({ error: "Downtime log not found" }, { status: 404 })

  const updated = await db.downtimeLog.update({ where: { id }, data: { endedAt: new Date() } })
  await db.equipment.update({ where: { id: log.equipmentId }, data: { status: "OPERATIONAL" } })

  await logAudit({ orgId, userId: user.id, action: "downtime_end", entityType: "Equipment", entityId: log.equipmentId, after: updated })

  return NextResponse.json(updated)
})
