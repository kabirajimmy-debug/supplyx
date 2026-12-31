import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { workOrderSchema } from "@/lib/validations/maintenance"
import { nextWorkOrderNumber } from "@/lib/maintenance"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status") ?? undefined
  const priority = searchParams.get("priority") ?? undefined

  const db = tenantDb(orgId)
  const workOrders = await db.maintenanceWorkOrder.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(priority ? { priority: priority as never } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { equipment: { select: { name: true, assetNumber: true } }, technician: { select: { name: true } }, partsUsed: true },
  })
  return NextResponse.json({ workOrders })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = workOrderSchema.parse(body)

  const db = tenantDb(orgId)
  const workOrder = await db.maintenanceWorkOrder.create({
    data: {
      orgId,
      workOrderNumber: await nextWorkOrderNumber(orgId),
      title: data.title || null,
      equipmentId: data.equipmentId,
      type: data.type,
      priority: data.priority,
      description: data.description,
      requestedAt: data.requestedAt ? new Date(data.requestedAt) : null,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
      scheduledCompletionAt: data.scheduledCompletionAt ? new Date(data.scheduledCompletionAt) : null,
      estimatedHours: data.estimatedHours,
      recurrenceDays: data.recurrenceDays,
      technicianId: data.technicianId || null,
      status: "SCHEDULED",
    },
  })

  // A new CM work order implies the equipment has a problem right now; a new
  // PM work order is just a future plan. Neither should override equipment
  // already marked DOWN (via the downtime-log flow) or RETIRED.
  const equipment = await db.equipment.findUnique({ where: { id: data.equipmentId } })
  if (equipment && equipment.status !== "DOWN" && equipment.status !== "RETIRED") {
    await db.equipment.update({
      where: { id: data.equipmentId },
      data: { status: data.type === "CM" ? "MAINTENANCE" : "SCHEDULED_MAINTENANCE" },
    })
  }

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "MaintenanceWorkOrder", entityId: workOrder.id, after: workOrder })

  return NextResponse.json(workOrder, { status: 201 })
})
