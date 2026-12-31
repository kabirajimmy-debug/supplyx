"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface LogisticsAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

export interface LogisticsDashboard {
  activeShipments: number
  delayedShipments: number
  inTransit: number
  atCustoms: number
  deliveredThisMonth: number
  totalContainers: number
  byStatus: { status: string; count: number }[]
  byMode: { mode: string; count: number }[]
  alerts: LogisticsAlert[]
}

export function useLogisticsDashboard() {
  return useSuspenseQuery({
    queryKey: ["logistics", "dashboard"],
    queryFn: () => apiFetch<LogisticsDashboard>("/api/v1/logistics/dashboard"),
  })
}
