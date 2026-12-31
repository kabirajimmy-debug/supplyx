import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { downtimeLogSchema } from "@/lib/validations/maintenance"

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = downtimeLogSchema.parse(body)

  const db = tenantDb(orgId)
  const log = await db.downtimeLog.create({
    data: { orgId, equipmentId: data.equipmentId, startedAt: new Date(), reason: data.reason },
  })
  await db.equipment.update({ where: { id: data.equipmentId }, data: { status: "DOWN" } })

  await logAudit({ orgId, userId: user.id, action: "downtime_start", entityType: "Equipment", entityId: data.equipmentId, after: log })

  return NextResponse.json(log, { status: 201 })
})
