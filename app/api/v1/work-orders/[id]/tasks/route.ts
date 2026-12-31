import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { createTaskSchema } from "@/lib/validations/work-order-tasks"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: workOrderId } = await params
  const { description } = createTaskSchema.parse(await request.json())

  const db = tenantDb(orgId)
  // WorkOrderTask has no orgId of its own — verifying the parent work order
  // belongs to this org (via tenantDb) before touching it is what makes
  // this safe, the same pattern used for SparePartUsage.
  const workOrder = await db.maintenanceWorkOrder.findUnique({ where: { id: workOrderId } })
  if (!workOrder) return NextResponse.json({ error: "Work order not found" }, { status: 404 })

  const count = await db.workOrderTask.count({ where: { workOrderId } })
  const task = await db.workOrderTask.create({ data: { workOrderId, description, order: count } })

  await logAudit({ orgId, userId: user.id, action: "add_task", entityType: "MaintenanceWorkOrder", entityId: workOrderId, after: task })

  return NextResponse.json(task, { status: 201 })
})
