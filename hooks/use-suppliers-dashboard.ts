"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface SupplierAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

export interface SuppliersDashboard {
  activeSuppliers: number
  pendingVerification: number
  avgQualityScore: number | null
  avgDeliveryScore: number | null
  avgRiskScore: number | null
  byStatus: { status: string; count: number }[]
  topBySpend: { id: string; name: string; totalSpend: number }[]
  alerts: SupplierAlert[]
}

export function useSuppliersDashboard() {
  return useSuspenseQuery({
    queryKey: ["suppliers", "dashboard"],
    queryFn: () => apiFetch<SuppliersDashboard>("/api/v1/suppliers/dashboard"),
  })
}
