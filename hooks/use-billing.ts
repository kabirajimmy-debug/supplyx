"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface BillingData {
  stripeConfigured: boolean
  periodStart: string
  usageByType: Record<string, number>
  totalEvents: number
  projectedCost: number
  invoices: { id: string; amount: number; status: string; created: string }[]
}

export function useBilling() {
  return useSuspenseQuery({ queryKey: ["billing"], queryFn: () => apiFetch<BillingData>("/api/v1/billing") })
}
