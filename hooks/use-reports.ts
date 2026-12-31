"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export function useSpendByCategoryReport() {
  return useSuspenseQuery({
    queryKey: ["reports", "spend-by-category"],
    queryFn: () => apiFetch<{ rows: { category: string; spend: number }[] }>("/api/v1/reports/spend-by-category"),
  })
}

export function useInventoryTurnoverReport() {
  return useSuspenseQuery({
    queryKey: ["reports", "inventory-turnover"],
    queryFn: () =>
      apiFetch<{ rows: { sku: string; name: string; onHand: number; issuedLast90Days: number; turnoverRatio: number | null; agingDays: number | null }[] }>(
        "/api/v1/reports/inventory-turnover"
      ),
  })
}

export function useSupplierPerformanceReport() {
  return useSuspenseQuery({
    queryKey: ["reports", "supplier-performance"],
    queryFn: () =>
      apiFetch<{ rows: { name: string; country: string; status: string; qualityScore: number; deliveryScore: number; riskScore: number; poCount: number; totalSpend: number }[] }>(
        "/api/v1/reports/supplier-performance"
      ),
  })
}

export function useLogisticsCostReport() {
  return useSuspenseQuery({
    queryKey: ["reports", "logistics-cost"],
    queryFn: () =>
      apiFetch<{ rows: { shipmentId: string; poNumber: string | null; mode: string; route: string; status: string; purchaseCost: number; freightTotal: number; landedCost: number }[] }>(
        "/api/v1/reports/logistics-cost"
      ),
  })
}

export function useMaintenanceCostReport() {
  return useSuspenseQuery({
    queryKey: ["reports", "maintenance-cost"],
    queryFn: () =>
      apiFetch<{
        rows: {
          workOrderNumber: string
          equipment: string
          type: string
          status: string
          technician: string | null
          partsCost: number
          laborCost: number
          vendorCost: number
          otherCost: number
          totalCost: number
          createdAt: string
        }[]
      }>("/api/v1/reports/maintenance-cost"),
  })
}
