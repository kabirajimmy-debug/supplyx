"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface RiskItem {
  dimension: string
  level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  subject: string
  detail: string
  entityType: string
  entityId: string
}

export interface RiskRegister {
  items: RiskItem[]
  totals: { critical: number; high: number; medium: number; low: number }
}

export function useRiskRegister() {
  return useSuspenseQuery({ queryKey: ["risk-register"], queryFn: () => apiFetch<RiskRegister>("/api/v1/risk-register") })
}
