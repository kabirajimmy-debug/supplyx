"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface ProcurementAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

export interface ProcurementDashboard {
  totalSpend: number
  openPOs: number
  pendingApprovals: number
  openRFQs: number
  activeRequisitions: number
  avgLeadTimeDays: number | null
  alerts: ProcurementAlert[]
}

export function useProcurementDashboard() {
  return useSuspenseQuery({
    queryKey: ["procurement", "dashboard"],
    queryFn: () => apiFetch<ProcurementDashboard>("/api/v1/procurement/dashboard"),
  })
}
