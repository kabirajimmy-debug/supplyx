"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface PendingReceipt {
  id: string
  receivedAt: string
  po: { id: string; poNumber: string; supplier: { name: string } }
  warehouse: { name: string } | null
  receivedBy: { name: string }
  lines: { id: string; qtyReceived: string; lotNumber: string | null; expiryDate: string | null; poLine: { description: string; uom: string | null; product: { sku: string } | null } }[]
}

export function usePendingInspections() {
  return useQuery({ queryKey: ["goods-in"], queryFn: () => apiFetch<{ receipts: PendingReceipt[] }>("/api/v1/goods-receipts") })
}

export function useReleaseReceipt() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; notes?: string; lines: { lineId: string; qtyAccepted: number; qtyRejected: number }[] }) =>
      apiFetch<{ result: string }>(`/api/v1/goods-receipts/${id}/release`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goods-in"] })
      qc.invalidateQueries({ queryKey: ["purchase-orders"] })
      qc.invalidateQueries({ queryKey: ["lots"] })
    },
  })
}

export interface LotRow {
  productId: string
  sku: string
  name: string
  uom: string
  warehouseId: string
  warehouse: string
  lotNumber: string | null
  status: string
  expiryDate: string | null
  daysLeft: number | null
  qty: number
  value: number
}

export function useLots(withinDays: string, warehouseId: string) {
  const q = new URLSearchParams()
  if (withinDays) q.set("withinDays", withinDays)
  if (warehouseId) q.set("warehouseId", warehouseId)
  return useQuery({ queryKey: ["lots", withinDays, warehouseId], queryFn: () => apiFetch<{ rows: LotRow[]; expired: number; expiringIn30: number; quarantined: number }>(`/api/v1/inventory/lots?${q}`) })
}
