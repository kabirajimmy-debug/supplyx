"use client"

import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { ManufacturingInsight, ScheduledOrder, WorkCenterLoad } from "@/app/api/v1/manufacturing/dashboard/route"

export type { ManufacturingInsight, ScheduledOrder, WorkCenterLoad } from "@/app/api/v1/manufacturing/dashboard/route"

export interface ManufacturingDashboardResponse {
  periodDays: number
  kpis: {
    openOrders: number
    inProgress: number
    wipUnits: number
    lateOrders: number
    customerAtRisk: number
    completedInPeriod: number
    unitsInPeriod: number
    scheduleAdherencePercent: number | null
    firstPassYieldPercent: number | null
    scrapRatePercent: number | null
    avgCycleDays: number | null
  }
  oee: {
    oeePercent: number | null
    availabilityPercent: number | null
    performancePercent: number | null
    qualityPercent: number | null
    basis: { timedOperations: number; inspectedOperations: number; finishedOrders: number; runHours: number; downtimeHours: number }
  }
  pipeline: { status: string; count: number }[]
  schedule: ScheduledOrder[]
  workCenters: WorkCenterLoad[]
  throughput: { week: string; orders: number; units: number; scrap: number }[]
  downtime: { reason: string; hours: number }[]
  insights: ManufacturingInsight[]
  serverTime: string
}

/** Shop-floor performance, re-polled every 30 s so the board follows operations as they are started and completed. */
export function useManufacturingDashboard() {
  return useQuery({
    queryKey: ["manufacturing", "dashboard"],
    queryFn: () => apiFetch<ManufacturingDashboardResponse>("/api/v1/manufacturing/dashboard"),
    refetchInterval: 30_000,
    staleTime: 10_000,
  })
}
