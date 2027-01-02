"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { LandedCostInput } from "@/lib/validations/costing"

export interface LandedCostRecord {
  id: string
  description: string
  method: string
  amount: string
  currency: string
  exchangeRate: string
  baseAmount: string
  capitalisedAmount: string
  expensedAmount: string
  allocations: { poLineId: string; productId: string; description: string; basis: number; amount: number; capitalised: number; expensed: number }[]
  createdAt: string
  createdBy: { name: string }
  shipment: { id: string; referenceNumber: string | null } | null
}

export interface LandedCostSuggestion {
  freightCostId: string
  shipmentId: string
  shipmentRef: string | null
  description: string
  amount: number
  currency: string
}

export function useLandedCosts(poId: string) {
  return useQuery({
    queryKey: ["landed-costs", poId],
    queryFn: () => apiFetch<{ baseCurrency: string; landedCosts: LandedCostRecord[]; suggestions: LandedCostSuggestion[] }>(`/api/v1/purchase-orders/${poId}/landed-costs`),
  })
}

export function useAddLandedCost(poId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: LandedCostInput) => apiFetch<LandedCostRecord>(`/api/v1/purchase-orders/${poId}/landed-costs`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["landed-costs", poId] })
      qc.invalidateQueries({ queryKey: ["stock-valuation"] })
    },
  })
}

export interface StockValuation {
  currency: string
  totalValue: number
  uncosted: number
  rows: {
    productId: string
    sku: string
    name: string
    category: string | null
    uom: string
    qty: number
    unitCost: number | null
    costSource: "AVERAGE" | "STANDARD" | "NONE"
    value: number
    warehouses: { warehouseId: string; name: string; qty: number; value: number }[]
  }[]
  warehouses: { warehouseId: string; name: string; value: number }[]
}

export function useStockValuation(warehouseId: string) {
  return useSuspenseQuery({
    queryKey: ["stock-valuation", warehouseId],
    queryFn: () => apiFetch<StockValuation>(`/api/v1/inventory/valuation${warehouseId ? `?warehouseId=${warehouseId}` : ""}`),
  })
}
