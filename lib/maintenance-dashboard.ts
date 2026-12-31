import { tenantDb } from "@/lib/tenant-db"

const OPEN_STATUSES = ["DRAFT", "REQUESTED", "APPROVED", "SCHEDULED", "IN_PROGRESS", "WAITING_FOR_PARTS", "ON_HOLD"] as const

export async function computeMaintenanceDashboard(orgId: string) {
  const db = tenantDb(orgId)
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const in7Days = new Date(now.getTime() + 7 * 86_400_000)

  const [
    equipmentByStatus,
    openWorkOrders,
    inProgressWorkOrders,
    overdueWorkOrders,
    completedThisMonth,
    upcomingPmCount,
    workOrdersByStatus,
    workOrdersByPriority,
    pmVsCm,
    monthWorkOrders,
    downtimeLogsThisMonth,
    completedCmThisMonth,
  ] = await Promise.all([
    db.equipment.groupBy({ by: ["status"], _count: true }),
    db.maintenanceWorkOrder.count({ where: { status: { in: [...OPEN_STATUSES] } } }),
    db.maintenanceWorkOrder.count({ where: { status: "IN_PROGRESS" } }),
    db.maintenanceWorkOrder.count({ where: { status: { in: [...OPEN_STATUSES] }, scheduledCompletionAt: { lt: now } } }),
    db.maintenanceWorkOrder.count({ where: { status: "COMPLETED", completedAt: { gte: monthStart } } }),
    db.maintenancePlan.count({ where: { active: true, nextDueAt: { lte: in7Days } } }),
    db.maintenanceWorkOrder.groupBy({ by: ["status"], _count: true }),
    db.maintenanceWorkOrder.groupBy({ by: ["priority"], _count: true }),
    db.maintenanceWorkOrder.groupBy({ by: ["type"], _count: true }),
    db.maintenanceWorkOrder.findMany({
      where: { createdAt: { gte: monthStart } },
      include: { partsUsed: { include: { product: { select: { cost: true } } } }, laborEntries: true },
    }),
    db.downtimeLog.findMany({ where: { startedAt: { gte: monthStart } } }),
    db.maintenanceWorkOrder.findMany({
      where: { type: "CM", status: "COMPLETED", completedAt: { gte: monthStart }, startedAt: { not: null } },
      select: { startedAt: true, completedAt: true },
    }),
  ])

  const statusCounts = Object.fromEntries(equipmentByStatus.map((r) => [r.status, r._count]))
  const totalEquipment = equipmentByStatus.reduce((sum, r) => sum + r._count, 0)

  const totalCostThisMonth = monthWorkOrders.reduce((sum, wo) => {
    const parts = wo.partsUsed.reduce((s, p) => s + Number(p.qtyUsed) * Number(p.product.cost ?? 0), 0)
    const labor = wo.laborEntries.reduce((s, e) => s + Number(e.laborCost ?? 0), 0)
    return sum + parts + labor + Number(wo.vendorCost ?? 0) + Number(wo.otherCost ?? 0)
  }, 0)

  const downtimeHoursThisMonth = downtimeLogsThisMonth.reduce((sum, log) => {
    const end = log.endedAt ?? now
    return sum + Math.max(0, end.getTime() - log.startedAt.getTime()) / 3_600_000
  }, 0)

  const repairTimes = completedCmThisMonth
    .filter((wo) => wo.startedAt && wo.completedAt)
    .map((wo) => (wo.completedAt!.getTime() - wo.startedAt!.getTime()) / 3_600_000)
  const avgRepairTimeHours = repairTimes.length > 0 ? repairTimes.reduce((a, b) => a + b, 0) / repairTimes.length : 0

  return {
    kpis: {
      totalEquipment,
      operational: statusCounts.OPERATIONAL ?? 0,
      underMaintenance: (statusCounts.MAINTENANCE ?? 0) + (statusCounts.SCHEDULED_MAINTENANCE ?? 0),
      outOfService: statusCounts.DOWN ?? 0,
      retired: statusCounts.RETIRED ?? 0,
      openWorkOrders,
      inProgressWorkOrders,
      overdueWorkOrders,
      completedThisMonth,
      upcomingPmCount,
      totalCostThisMonth,
      downtimeHoursThisMonth: Math.round(downtimeHoursThisMonth * 10) / 10,
      avgRepairTimeHours: Math.round(avgRepairTimeHours * 10) / 10,
    },
    workOrdersByStatus: workOrdersByStatus.map((r) => ({ status: r.status, count: r._count })),
    workOrdersByPriority: workOrdersByPriority.map((r) => ({ priority: r.priority, count: r._count })),
    pmVsCm: pmVsCm.map((r) => ({ type: r.type, count: r._count })),
  }
}

export async function getUrgentWorkOrders(orgId: string) {
  const db = tenantDb(orgId)
  return db.maintenanceWorkOrder.findMany({
    where: {
      status: { in: [...OPEN_STATUSES] },
      OR: [{ priority: { in: ["HIGH", "CRITICAL"] } }, { scheduledCompletionAt: { lt: new Date() } }],
    },
    orderBy: [{ priority: "desc" }, { scheduledCompletionAt: "asc" }],
    take: 10,
    include: { equipment: { select: { name: true, assetNumber: true } } },
  })
}

export async function getUpcomingMaintenance(orgId: string) {
  const db = tenantDb(orgId)
  const in14Days = new Date(Date.now() + 14 * 86_400_000)
  return db.maintenancePlan.findMany({
    where: { active: true, nextDueAt: { lte: in14Days } },
    orderBy: { nextDueAt: "asc" },
    take: 10,
    include: { equipment: { select: { name: true, assetNumber: true } } },
  })
}

/** Real, computed alerts — not a fixed list. */
export async function getEquipmentAlerts(orgId: string) {
  const db = tenantDb(orgId)
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86_400_000)

  const [equipment, recentInspections] = await Promise.all([
    db.equipment.findMany({ where: { status: { in: ["OPERATIONAL", "MAINTENANCE", "SCHEDULED_MAINTENANCE"] } }, select: { id: true, name: true, assetNumber: true } }),
    db.equipmentInspection.findMany({ where: { createdAt: { gte: ninetyDaysAgo } }, select: { equipmentId: true } }),
  ])
  const inspectedIds = new Set(recentInspections.map((i) => i.equipmentId))

  const alerts: { type: string; message: string; equipmentId: string }[] = []
  for (const e of equipment) {
    if (!inspectedIds.has(e.id)) {
      alerts.push({ type: "inspection_overdue", message: `${e.assetNumber ?? e.name}: no inspection in 90+ days`, equipmentId: e.id })
    }
  }
  return alerts.slice(0, 15)
}
