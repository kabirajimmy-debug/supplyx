"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface StockCountListItem {
  id: string
  status: string
  createdAt: string
  warehouse: { name: string }
  lines: { id: string; productId: string; systemQty: string; countedQty: string | null; product: { name: string; sku: string } }[]
}

export function useStockCounts() {
  return useSuspenseQuery({
    queryKey: ["stock-counts"],
    queryFn: () => apiFetch<{ stockCounts: StockCountListItem[] }>("/api/v1/stock-counts"),
  })
}

export function useCreateStockCount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (warehouseId: string) => apiFetch("/api/v1/stock-counts", { method: "POST", body: JSON.stringify({ warehouseId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["stock-counts"] }),
  })
}

export function useCompleteStockCount(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (lines: { productId: string; countedQty: number }[]) =>
      apiFetch(`/api/v1/stock-counts/${id}/complete`, { method: "POST", body: JSON.stringify({ lines }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock-counts"] })
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
      queryClient.invalidateQueries({ queryKey: ["warehouses"] })
    },
  })
}
