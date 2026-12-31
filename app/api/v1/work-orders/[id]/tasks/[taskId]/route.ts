import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { updateTaskSchema } from "@/lib/validations/work-order-tasks"

type Params = { params: Promise<{ id: string; taskId: string }> }

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: workOrderId, taskId } = await params
  const data = updateTaskSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const workOrder = await db.maintenanceWorkOrder.findUnique({ where: { id: workOrderId } })
  if (!workOrder) return NextResponse.json({ error: "Work order not found" }, { status: 404 })

  const existing = await db.workOrderTask.findUnique({ where: { id: taskId } })
  if (!existing || existing.workOrderId !== workOrderId) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 })
  }

  const task = await db.workOrderTask.update({ where: { id: taskId }, data })

  await logAudit({
    orgId,
    userId: user.id,
    action: "update_task",
    entityType: "MaintenanceWorkOrder",
    entityId: workOrderId,
    before: { completed: existing.completed },
    after: { completed: task.completed },
  })

  return NextResponse.json(task)
})
