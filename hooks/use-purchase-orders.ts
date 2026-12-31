"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { PurchaseOrderInput } from "@/lib/validations/purchase-order"
import type { GoodsReceiptInput } from "@/lib/validations/procurement"

export function usePurchaseOrders() {
  return useSuspenseQuery({
    queryKey: ["purchase-orders"],
    queryFn: () => apiFetch<{ purchaseOrders: PurchaseOrderListItem[] }>("/api/v1/purchase-orders"),
  })
}

export function usePurchaseOrder(id: string) {
  return useSuspenseQuery({
    queryKey: ["purchase-orders", id],
    queryFn: () => apiFetch<PurchaseOrderDetail>(`/api/v1/purchase-orders/${id}`),
  })
}

export interface PurchaseOrderListItem {
  id: string
  poNumber: string
  status: string
  currency: string
  isBlanket: boolean
  createdAt: string
  supplier: { name: string }
  lines: { qty: string; unitPrice: string }[]
}

export interface PurchaseOrderDetail extends PurchaseOrderListItem {
  incoterms: string | null
  supplier: { id: string; name: string; country: string }
  lines: { id: string; description: string; qty: string; unitPrice: string; receivedQty: string; product: { name: string; sku: string } | null }[]
  goodsReceipts: { id: string; receivedAt: string; notes: string | null; receivedBy: { name: string }; lines: { poLineId: string; qtyReceived: string; condition: string | null }[] }[]
  approval: {
    id: string
    status: string
    currentStep: number
    decisions: { id: string; stepIndex: number; decision: string; note: string | null; createdAt: string }[]
  } | null
}

/** Non-suspending — for populating a <select> without blocking the whole page. */
export function usePurchaseOrdersOptions() {
  return useQuery({
    queryKey: ["purchase-orders", "options"],
    queryFn: () => apiFetch<{ purchaseOrders: PurchaseOrderListItem[] }>("/api/v1/purchase-orders"),
  })
}

export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PurchaseOrderInput | { quotationId: string }) =>
      apiFetch("/api/v1/purchase-orders", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  })
}

export function useSubmitPurchaseOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/purchase-orders/${id}/submit`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  })
}

export function useDecidePurchaseOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { decision: "APPROVED" | "REJECTED"; note?: string }) =>
      apiFetch(`/api/v1/purchase-orders/${id}/decide`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  })
}

export function useReceiveGoods(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: GoodsReceiptInput) =>
      apiFetch(`/api/v1/purchase-orders/${id}/receipts`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  })
}

export function useThreeWayMatch(id: string) {
  return useSuspenseQuery({
    queryKey: ["purchase-orders", id, "match"],
    queryFn: () =>
      apiFetch<{
        overallStatus: string
        lines: { poLineId: string; description: string; orderedQty: number; receivedQty: number; invoicedQty: number; unitPrice: number; priceMatches: boolean; status: string }[]
      }>(`/api/v1/purchase-orders/${id}/match`),
  })
}
