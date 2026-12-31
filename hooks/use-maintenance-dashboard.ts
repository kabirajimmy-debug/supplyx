"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface MaintenanceDashboardData {
  kpis: {
    totalEquipment: number
    operational: number
    underMaintenance: number
    outOfService: number
    retired: number
    openWorkOrders: number
    inProgressWorkOrders: number
    overdueWorkOrders: number
    completedThisMonth: number
    upcomingPmCount: number
    totalCostThisMonth: number
    downtimeHoursThisMonth: number
    avgRepairTimeHours: number
  }
  workOrdersByStatus: { status: string; count: number }[]
  workOrdersByPriority: { priority: string; count: number }[]
  pmVsCm: { type: string; count: number }[]
  urgentWorkOrders: { id: string; workOrderNumber: string | null; title: string | null; priority: string; scheduledCompletionAt: string | null; equipment: { name: string; assetNumber: string | null } }[]
  upcomingMaintenance: { id: string; name: string; nextDueAt: string | null; equipment: { name: string; assetNumber: string | null } }[]
  alerts: { type: string; message: string; equipmentId: string }[]
}

export function useMaintenanceDashboard() {
  return useSuspenseQuery({
    queryKey: ["maintenance-dashboard"],
    queryFn: () => apiFetch<MaintenanceDashboardData>("/api/v1/maintenance-dashboard"),
  })
}
