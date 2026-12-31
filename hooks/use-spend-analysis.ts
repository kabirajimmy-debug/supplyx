"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface SpendAnalysis {
  total: number
  bySupplier: { supplierId: string; supplierName: string; total: number }[]
  byMonth: { month: string; amount: number }[]
  byCategory: { category: string; amount: number }[]
}

export function useSpendAnalysis() {
  return useSuspenseQuery({
    queryKey: ["spend-analysis"],
    queryFn: () => apiFetch<SpendAnalysis>("/api/v1/spend-analysis"),
  })
}
