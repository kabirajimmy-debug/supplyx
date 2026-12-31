import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { workCenterSchema } from "@/lib/validations/manufacturing"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const workCenters = await tenantDb(orgId).workCenter.findMany({ orderBy: { name: "asc" } })
  return NextResponse.json({ workCenters })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = workCenterSchema.parse(body)
  const workCenter = await tenantDb(orgId).workCenter.create({
    data: {
      orgId,
      name: data.name,
      description: data.description,
      laborRatePerHour: data.laborRatePerHour,
      machineRatePerHour: data.machineRatePerHour,
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "WorkCenter", entityId: workCenter.id, after: workCenter })
  return NextResponse.json(workCenter, { status: 201 })
})
