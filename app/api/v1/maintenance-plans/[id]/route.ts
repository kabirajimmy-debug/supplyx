import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { maintenancePlanSchema } from "@/lib/validations/maintenance-plans"
import { updateMaintenancePlan } from "@/lib/maintenance-plans"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const plan = await tenantDb(orgId).maintenancePlan.findUnique({
    where: { id },
    include: {
      equipment: { select: { name: true, assetNumber: true } },
      technician: { select: { name: true } },
      workOrders: { orderBy: { createdAt: "desc" }, select: { id: true, workOrderNumber: true, status: true, scheduledAt: true, completedAt: true } },
    },
  })

  if (!plan) return NextResponse.json({ error: "Maintenance plan not found" }, { status: 404 })
  return NextResponse.json(plan)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = maintenancePlanSchema.parse(await request.json())

  try {
    const updated = await updateMaintenancePlan(orgId, user.id, id, data)
    return NextResponse.json(updated)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't update plan"
    return NextResponse.json({ error: message }, { status: message === "Maintenance plan not found" ? 404 : 400 })
  }
})
