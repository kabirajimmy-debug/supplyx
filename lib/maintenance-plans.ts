import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { nextWorkOrderNumber } from "@/lib/maintenance"
import type { MaintenancePlanInput } from "@/lib/validations/maintenance-plans"

function computeNextDueAt(frequencyType: string, frequencyDays: number | undefined | null, from: Date): Date | null {
  if (frequencyType === "TIME" && frequencyDays) {
    const next = new Date(from)
    next.setDate(next.getDate() + frequencyDays)
    return next
  }
  // USAGE-type plans have no meter-reading input in this app yet, so
  // nextDueAt is left for a human to set manually rather than computed from
  // a fake usage feed — see the model's own doc comment in schema.prisma.
  return null
}

export async function createMaintenancePlan(orgId: string, userId: string, data: MaintenancePlanInput) {
  const db = tenantDb(orgId)
  const plan = await db.maintenancePlan.create({
    data: {
      orgId,
      name: data.name,
      equipmentId: data.equipmentId,
      taskDescription: data.taskDescription || null,
      checklistTemplate: data.checklistTemplate ?? undefined,
      frequencyType: data.frequencyType,
      frequencyDays: data.frequencyDays,
      frequencyUsage: data.frequencyUsage,
      usageUnit: data.usageUnit || null,
      priority: data.priority,
      technicianId: data.technicianId || null,
      estimatedHours: data.estimatedHours,
      active: data.active,
      nextDueAt: computeNextDueAt(data.frequencyType, data.frequencyDays, new Date()),
    },
  })
  await logAudit({ orgId, userId, action: "create", entityType: "MaintenancePlan", entityId: plan.id, after: plan })
  return plan
}

export async function updateMaintenancePlan(orgId: string, userId: string, planId: string, data: MaintenancePlanInput) {
  const db = tenantDb(orgId)
  const before = await db.maintenancePlan.findUnique({ where: { id: planId } })
  if (!before) throw new Error("Maintenance plan not found")

  const plan = await db.maintenancePlan.update({
    where: { id: planId },
    data: {
      name: data.name,
      equipmentId: data.equipmentId,
      taskDescription: data.taskDescription || null,
      checklistTemplate: data.checklistTemplate ?? undefined,
      frequencyType: data.frequencyType,
      frequencyDays: data.frequencyDays,
      frequencyUsage: data.frequencyUsage,
      usageUnit: data.usageUnit || null,
      priority: data.priority,
      technicianId: data.technicianId || null,
      estimatedHours: data.estimatedHours,
      active: data.active,
    },
  })
  await logAudit({ orgId, userId, action: "update", entityType: "MaintenancePlan", entityId: planId, before, after: plan })
  return plan
}

/**
 * Creates a work order for every active, TIME-frequency plan whose
 * nextDueAt has passed and which doesn't already have an open work order
 * (so re-running this is always safe — it never double-books a plan).
 * USAGE-frequency plans are skipped here for the reason in computeNextDueAt.
 */
export async function generateDueWorkOrders(orgId: string, userId: string | null) {
  const db = tenantDb(orgId)
  const now = new Date()

  const duePlans = await db.maintenancePlan.findMany({
    where: { active: true, frequencyType: "TIME", nextDueAt: { lte: now } },
  })

  const created: string[] = []
  for (const plan of duePlans) {
    const openWorkOrder = await db.maintenanceWorkOrder.findFirst({
      where: { planId: plan.id, status: { notIn: ["COMPLETED", "CANCELLED"] } },
    })
    if (openWorkOrder) continue

    const workOrder = await db.maintenanceWorkOrder.create({
      data: {
        orgId,
        workOrderNumber: await nextWorkOrderNumber(orgId),
        planId: plan.id,
        title: plan.name,
        equipmentId: plan.equipmentId,
        type: "PM",
        status: "SCHEDULED",
        priority: plan.priority,
        description: plan.taskDescription,
        scheduledAt: plan.nextDueAt,
        estimatedHours: plan.estimatedHours,
        technicianId: plan.technicianId,
        recurrenceDays: plan.frequencyDays,
      },
    })

    const checklist = Array.isArray(plan.checklistTemplate) ? (plan.checklistTemplate as { description: string }[]) : []
    if (checklist.length > 0) {
      await db.workOrderTask.createMany({
        data: checklist.map((item, i) => ({ workOrderId: workOrder.id, description: item.description, order: i })),
      })
    }

    await db.equipment.updateMany({
      where: { id: plan.equipmentId, status: { notIn: ["DOWN", "RETIRED"] } },
      data: { status: "SCHEDULED_MAINTENANCE" },
    })

    await db.maintenancePlan.update({
      where: { id: plan.id },
      data: { lastGeneratedAt: now, nextDueAt: computeNextDueAt(plan.frequencyType, plan.frequencyDays, now) },
    })

    await logAudit({
      orgId,
      userId,
      action: "auto_generate_work_order",
      entityType: "MaintenancePlan",
      entityId: plan.id,
      after: { workOrderId: workOrder.id },
    })

    created.push(workOrder.id)
  }

  return created
}
