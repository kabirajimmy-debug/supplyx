import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { maintenancePlanSchema } from "@/lib/validations/maintenance-plans"
import { createMaintenancePlan } from "@/lib/maintenance-plans"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const plans = await db.maintenancePlan.findMany({
    orderBy: { createdAt: "desc" },
    include: { equipment: { select: { name: true, assetNumber: true } }, technician: { select: { name: true } } },
  })
  return NextResponse.json({ plans })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = maintenancePlanSchema.parse(await request.json())
  const plan = await createMaintenancePlan(orgId, user.id, data)
  return NextResponse.json(plan, { status: 201 })
})
