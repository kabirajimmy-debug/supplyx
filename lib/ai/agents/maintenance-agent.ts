import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { computeMaintenanceDashboard, getEquipmentAlerts, getUpcomingMaintenance, getUrgentWorkOrders } from "@/lib/maintenance-dashboard"

/** Manufacturing & Maintenance Agent — production orders plus the existing maintenance dashboard services. */
export function buildMaintenanceAgentTools(orgId: string, db: TenantDb) {
  return {
    getMaintenanceOverview: tool({
      description: "Maintenance KPIs, urgent open work orders, equipment alerts (e.g. overdue inspections) and upcoming preventive maintenance.",
      inputSchema: z.object({}),
      execute: async () => {
        const [kpis, urgent, alerts, upcoming] = await Promise.all([
          computeMaintenanceDashboard(orgId),
          getUrgentWorkOrders(orgId),
          getEquipmentAlerts(orgId),
          getUpcomingMaintenance(orgId),
        ])
        return { kpis, urgentWorkOrders: urgent, equipmentAlerts: alerts, upcomingMaintenance: upcoming }
      },
    }),

    getProductionStatus: tool({
      description: "Open production orders (not completed/closed/cancelled), flagging any past their planned completion date.",
      inputSchema: z.object({ limit: z.number().int().positive().max(50).default(25) }),
      execute: async ({ limit }) => {
        const now = new Date()
        const orders = await db.productionOrder.findMany({
          where: { status: { in: ["DRAFT", "RELEASED", "IN_PROGRESS"] } },
          orderBy: [{ plannedCompletionDate: "asc" }],
          take: limit,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            priority: true,
            qty: true,
            plannedStartDate: true,
            plannedCompletionDate: true,
            customerDeliveryDate: true,
            product: { select: { name: true, sku: true } },
          },
        })
        return {
          orders: orders.map((o) => ({
            ...o,
            qty: Number(o.qty),
            isLate: !!o.plannedCompletionDate && o.plannedCompletionDate < now,
          })),
        }
      },
    }),
  }
}
