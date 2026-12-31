import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { nextWorkOrderNumber } from "@/lib/maintenance"
import type { MaintenanceRequestInput } from "@/lib/validations/maintenance-requests"

export async function createMaintenanceRequest(orgId: string, requesterId: string, data: MaintenanceRequestInput) {
  const db = tenantDb(orgId)
  const request = await db.maintenanceRequest.create({
    data: {
      orgId,
      title: data.title,
      equipmentId: data.equipmentId || null,
      description: data.description,
      priority: data.priority,
      location: data.location || null,
      photoUrl: data.photoUrl || null,
      requesterId,
      status: "SUBMITTED",
    },
  })
  await logAudit({ orgId, userId: requesterId, action: "create", entityType: "MaintenanceRequest", entityId: request.id, after: request })
  return request
}

export async function reviewMaintenanceRequest(
  orgId: string,
  reviewerId: string,
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  reviewNotes?: string
) {
  const db = tenantDb(orgId)
  const before = await db.maintenanceRequest.findUnique({ where: { id: requestId } })
  if (!before) throw new Error("Maintenance request not found")
  if (before.status !== "SUBMITTED" && before.status !== "UNDER_REVIEW") {
    throw new Error("This request has already been decided")
  }

  const updated = await db.maintenanceRequest.update({
    where: { id: requestId },
    data: { status: decision, reviewNotes, reviewedById: reviewerId },
  })
  await logAudit({
    orgId,
    userId: reviewerId,
    action: decision === "APPROVED" ? "approve" : "reject",
    entityType: "MaintenanceRequest",
    entityId: requestId,
    before: { status: before.status },
    after: { status: updated.status },
  })
  return updated
}

/** Converts an approved request into a real work order, linking both records together. */
export async function convertRequestToWorkOrder(orgId: string, userId: string, requestId: string) {
  const db = tenantDb(orgId)
  const request = await db.maintenanceRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error("Maintenance request not found")
  if (request.status !== "APPROVED") throw new Error("Only approved requests can be converted")
  if (!request.equipmentId) throw new Error("This request has no equipment linked — assign one before converting")

  const workOrder = await db.maintenanceWorkOrder.create({
    data: {
      orgId,
      workOrderNumber: await nextWorkOrderNumber(orgId),
      title: request.title,
      equipmentId: request.equipmentId,
      type: "CM",
      status: "SCHEDULED",
      priority: request.priority,
      description: request.description,
    },
  })

  const updated = await db.maintenanceRequest.update({
    where: { id: requestId },
    data: { status: "CONVERTED", convertedWorkOrderId: workOrder.id },
  })

  await db.equipment.updateMany({
    where: { id: request.equipmentId, status: { notIn: ["DOWN", "RETIRED"] } },
    data: { status: "MAINTENANCE" },
  })

  await logAudit({
    orgId,
    userId,
    action: "convert_to_work_order",
    entityType: "MaintenanceRequest",
    entityId: requestId,
    after: { workOrderId: workOrder.id },
  })

  return { request: updated, workOrder }
}
