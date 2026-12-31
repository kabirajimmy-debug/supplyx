import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { postInventoryTransaction } from "@/lib/inventory"

type TenantDb = ReturnType<typeof tenantDb>

export async function nextAssetNumber(orgId: string) {
  const db = tenantDb(orgId)
  const count = await db.equipment.count()
  return `EQ-${String(count + 1).padStart(5, "0")}`
}

export async function nextWorkOrderNumber(orgId: string) {
  const db = tenantDb(orgId)
  const count = await db.maintenanceWorkOrder.count()
  return `WO-${String(count + 1).padStart(5, "0")}`
}

/**
 * Derives Equipment.status from its own work orders: "Under Maintenance"
 * while a work order is actively IN_PROGRESS, "Scheduled for Maintenance"
 * when one is upcoming (SCHEDULED/APPROVED), otherwise "Operational".
 * Deliberately leaves DOWN and RETIRED alone — those are set by the
 * separate downtime-log flow (DOWN) or a manual retirement (RETIRED), and a
 * work-order status change shouldn't silently clear either one.
 */
export async function refreshEquipmentStatus(db: TenantDb, equipmentId: string) {
  const equipment = await db.equipment.findUnique({ where: { id: equipmentId } })
  if (!equipment || equipment.status === "DOWN" || equipment.status === "RETIRED") return

  const [active, upcoming] = await Promise.all([
    db.maintenanceWorkOrder.findFirst({ where: { equipmentId, status: "IN_PROGRESS" } }),
    db.maintenanceWorkOrder.findFirst({ where: { equipmentId, status: { in: ["SCHEDULED", "APPROVED", "REQUESTED"] } } }),
  ])

  const nextStatus = active ? "MAINTENANCE" : upcoming ? "SCHEDULED_MAINTENANCE" : "OPERATIONAL"
  if (equipment.status !== nextStatus) {
    await db.equipment.update({ where: { id: equipmentId }, data: { status: nextStatus } })
  }
}

export interface EquipmentUpdateData {
  name?: string
  category?: string | null
  manufacturer?: string | null
  model?: string | null
  serialNumber?: string | null
  criticality?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  workCenterId?: string | null
  location?: string | null
  purchaseDate?: Date | null
  installationDate?: Date | null
  warrantyExpiry?: Date | null
  purchaseCost?: number | null
  status?: "OPERATIONAL" | "DOWN" | "MAINTENANCE" | "SCHEDULED_MAINTENANCE" | "RETIRED"
}

export async function updateEquipment(orgId: string, userId: string, equipmentId: string, data: EquipmentUpdateData) {
  const db = tenantDb(orgId)
  const before = await db.equipment.findUnique({ where: { id: equipmentId } })
  if (!before) throw new Error("Equipment not found")

  const updated = await db.equipment.update({ where: { id: equipmentId }, data })
  await logAudit({ orgId, userId, action: "update", entityType: "Equipment", entityId: equipmentId, before, after: updated })
  return updated
}

/** Any transition except COMPLETED (which needs completeWorkOrder's extra inputs and PM-recurrence logic). */
export async function transitionWorkOrder(
  orgId: string,
  userId: string,
  workOrderId: string,
  newStatus: "DRAFT" | "REQUESTED" | "APPROVED" | "SCHEDULED" | "IN_PROGRESS" | "WAITING_FOR_PARTS" | "ON_HOLD" | "CANCELLED"
) {
  const db = tenantDb(orgId)
  const order = await db.maintenanceWorkOrder.findUnique({ where: { id: workOrderId } })
  if (!order) throw new Error("Work order not found")
  if (order.status === "COMPLETED" || order.status === "CANCELLED") {
    throw new Error("This work order is already closed")
  }

  const updated = await db.maintenanceWorkOrder.update({
    where: { id: workOrderId },
    data: {
      status: newStatus,
      startedAt: newStatus === "IN_PROGRESS" && !order.startedAt ? new Date() : undefined,
    },
  })

  await refreshEquipmentStatus(db, order.equipmentId)
  await logAudit({
    orgId,
    userId,
    action: "status_change",
    entityType: "MaintenanceWorkOrder",
    entityId: workOrderId,
    before: { status: order.status },
    after: { status: newStatus },
  })

  return updated
}

/** Consumes a spare part against a maintenance work order — decrements real inventory. */
export async function consumeSparePart(params: {
  orgId: string
  userId: string
  workOrderId: string
  productId: string
  warehouseId: string
  qty: number
}) {
  const db = tenantDb(params.orgId)

  const usage = await db.sparePartUsage.create({
    data: { workOrderId: params.workOrderId, productId: params.productId, qtyUsed: params.qty },
  })

  await postInventoryTransaction({
    orgId: params.orgId,
    userId: params.userId,
    productId: params.productId,
    warehouseId: params.warehouseId,
    type: "ISSUE",
    qty: -params.qty,
    referenceType: "MaintenanceWorkOrder",
    referenceId: params.workOrderId,
    notes: "Spare part consumption",
  })

  await logAudit({
    orgId: params.orgId,
    userId: params.userId,
    action: "consume_part",
    entityType: "MaintenanceWorkOrder",
    entityId: params.workOrderId,
    after: usage,
  })

  return usage
}

/** Completes a work order; for PM work orders with a recurrence interval, schedules the next occurrence. */
export async function completeWorkOrder(
  orgId: string,
  userId: string,
  workOrderId: string,
  extra?: { resolutionNotes?: string; actualHours?: number }
) {
  const db = tenantDb(orgId)
  const order = await db.maintenanceWorkOrder.findUnique({ where: { id: workOrderId } })
  if (!order) throw new Error("Work order not found")
  if (order.status === "COMPLETED" || order.status === "CANCELLED") {
    throw new Error("This work order is already closed")
  }

  const updated = await db.maintenanceWorkOrder.update({
    where: { id: workOrderId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      resolutionNotes: extra?.resolutionNotes,
      actualHours: extra?.actualHours,
    },
  })

  // Create the next PM recurrence (if any) BEFORE refreshing equipment
  // status — refreshEquipmentStatus looks at currently-open work orders, so
  // running it first would miss the just-created recurrence and leave
  // equipment showing OPERATIONAL for an equipment that actually has a new
  // PM work order already scheduled.
  if (order.type === "PM" && order.recurrenceDays) {
    const nextDate = new Date()
    nextDate.setDate(nextDate.getDate() + order.recurrenceDays)
    await db.maintenanceWorkOrder.create({
      data: {
        orgId,
        workOrderNumber: await nextWorkOrderNumber(orgId),
        title: order.title,
        equipmentId: order.equipmentId,
        type: "PM",
        status: "SCHEDULED",
        priority: order.priority,
        description: order.description,
        scheduledAt: nextDate,
        recurrenceDays: order.recurrenceDays,
      },
    })
  }

  await refreshEquipmentStatus(db, order.equipmentId)

  await logAudit({ orgId, userId, action: "complete", entityType: "MaintenanceWorkOrder", entityId: workOrderId, after: updated })

  return updated
}

/** Uptime % for an equipment over the trailing `periodDays`, based on real DowntimeLog entries. */
export async function calculateAvailability(orgId: string, equipmentId: string, periodDays = 30) {
  const db = tenantDb(orgId)
  const periodStart = new Date()
  periodStart.setDate(periodStart.getDate() - periodDays)
  const periodMs = periodDays * 24 * 60 * 60 * 1000

  const logs = await db.downtimeLog.findMany({
    where: { equipmentId, startedAt: { gte: periodStart } },
  })

  const downtimeMs = logs.reduce((sum, log) => {
    const end = log.endedAt ?? new Date()
    return sum + Math.max(0, end.getTime() - log.startedAt.getTime())
  }, 0)

  const availability = Math.max(0, Math.min(100, ((periodMs - downtimeMs) / periodMs) * 100))
  return { periodDays, downtimeHours: downtimeMs / 3_600_000, availabilityPercent: Math.round(availability * 10) / 10 }
}
