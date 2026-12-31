"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { StockReservationInput } from "@/lib/validations/warehouse"

export interface InventorySummaryRow {
  productId: string
  sku: string
  name: string
  uom: string
  onHand: number
  reserved: number
  available: number
  inTransit: number
  reorderPoint: number | null
  value: number | null
  status: "OUT_OF_STOCK" | "LOW_STOCK" | "OVERSTOCK" | "IN_STOCK"
}

export interface InventoryByWarehouse {
  warehouseId: string
  name: string
  country: string | null
  onHand: number
  reserved: number
  available: number
}

export interface InventoryImbalance {
  productId: string
  sku: string
  name: string
  warehouseName: string
  qty: number
}

export interface InventorySummary {
  rows: InventorySummaryRow[]
  byWarehouse: InventoryByWarehouse[]
  imbalances: InventoryImbalance[]
  totals: {
    outOfStock: number
    lowStock: number
    overstock: number
    inStock: number
    totalSkus: number
    totalValue: number
    totalAvailable: number
    totalReserved: number
    totalInTransit: number
    delayedShipments: number
  }
}

export function useInventorySummary() {
  return useSuspenseQuery({
    queryKey: ["inventory-summary"],
    queryFn: () => apiFetch<InventorySummary>("/api/v1/inventory/summary"),
  })
}

export interface StockReservation {
  id: string
  qty: string
  reason: string | null
  createdAt: string
  product: { sku: string; name: string }
  warehouse: { name: string }
}

export function useStockReservations() {
  return useSuspenseQuery({
    queryKey: ["inventory-reservations"],
    queryFn: () => apiFetch<{ reservations: StockReservation[] }>("/api/v1/inventory/reservations"),
  })
}

export function useReserveStock() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: StockReservationInput) => apiFetch("/api/v1/inventory/reservations", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
      queryClient.invalidateQueries({ queryKey: ["inventory-reservations"] })
    },
  })
}

export function useReleaseReservation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/inventory/reservations/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
      queryClient.invalidateQueries({ queryKey: ["inventory-reservations"] })
    },
  })
}
