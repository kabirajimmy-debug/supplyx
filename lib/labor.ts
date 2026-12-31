import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import type { LaborEntryInput } from "@/lib/validations/labor"

export async function createLaborEntry(orgId: string, actorUserId: string, workOrderId: string, data: LaborEntryInput) {
  const db = tenantDb(orgId)
  const workOrder = await db.maintenanceWorkOrder.findUnique({ where: { id: workOrderId } })
  if (!workOrder) throw new Error("Work order not found")

  const startTime = new Date(data.startTime)
  const endTime = data.endTime ? new Date(data.endTime) : null
  const hoursWorked = endTime ? (endTime.getTime() - startTime.getTime()) / 3_600_000 : null
  const laborCost = hoursWorked != null && data.hourlyRate != null ? hoursWorked * data.hourlyRate : null

  const entry = await db.laborEntry.create({
    data: {
      workOrderId,
      technicianId: data.technicianId,
      startTime,
      endTime,
      hoursWorked: hoursWorked ?? undefined,
      hourlyRate: data.hourlyRate,
      laborCost: laborCost ?? undefined,
    },
  })

  await logAudit({ orgId, userId: actorUserId, action: "add_labor_entry", entityType: "MaintenanceWorkOrder", entityId: workOrderId, after: entry })
  return entry
}
