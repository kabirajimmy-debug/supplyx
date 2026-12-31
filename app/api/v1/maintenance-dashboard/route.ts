import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { computeMaintenanceDashboard, getUrgentWorkOrders, getUpcomingMaintenance, getEquipmentAlerts } from "@/lib/maintenance-dashboard"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const [dashboard, urgentWorkOrders, upcomingMaintenance, alerts] = await Promise.all([
    computeMaintenanceDashboard(orgId),
    getUrgentWorkOrders(orgId),
    getUpcomingMaintenance(orgId),
    getEquipmentAlerts(orgId),
  ])
  return NextResponse.json({ ...dashboard, urgentWorkOrders, upcomingMaintenance, alerts })
})
