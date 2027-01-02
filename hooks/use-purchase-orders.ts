"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { AcknowledgePoInput, PurchaseOrderInput } from "@/lib/validations/purchase-order"
import type { ContractPriceCheck } from "@/lib/purchase-orders"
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
  supplierId: string
  poNumber: string
  status: string
  currency: string
  isBlanket: boolean
  createdAt: string
  supplier: { name: string }
  shippingCost: string | null
  requestedDeliveryDate: string | null
  promisedDeliveryDate: string | null
  lines: { qty: string; unitPrice: string; discountPercent: string | null; taxRatePercent: string | null }[]
}

export interface PurchaseOrderLineDetail {
  id: string
  productId: string | null
  description: string
  qty: string
  unitPrice: string
  receivedQty: string
  uom: string | null
  discountPercent: string | null
  taxRatePercent: string | null
  requestedDate: string | null
  product: { name: string; sku: string; hsCode: string | null; countryOfOrigin: string | null; batchTracked?: boolean; inspectOnReceipt?: boolean } | null
}

export interface PurchaseOrderDetail extends Omit<PurchaseOrderListItem, "lines"> {
  quotationId: string | null
  incoterms: string | null
  orderDate: string | null
  requestedDeliveryDate: string | null
  promisedDeliveryDate: string | null
  deliveryWarehouseId: string | null
  deliveryAddress: string | null
  incotermLocation: string | null
  paymentTerms: string | null
  buyerContactName: string | null
  buyerContactEmail: string | null
  supplierReference: string | null
  contractId: string | null
  revision: number
  sentAt: string | null
  acknowledgedAt: string | null
  acknowledgementRef: string | null
  shippingCost: string | null
  exchangeRate: string | null
  notes: string | null
  termsAndConditions: string | null
  supplier: {
    id: string
    name: string
    country: string
    address: string | null
    taxId: string | null
    website: string | null
    contacts: { name: string; email: string | null; phone: string | null }[]
  }
  deliveryWarehouse: { id: string; name: string; address: string | null; city: string | null; country: string | null } | null
  contract: { id: string; title: string; contractNumber: string | null } | null
  invoices: { id: string; invoiceNumber: string; amount: string; currency: string; status: string; type: string; dueDate: string | null }[]
  contractChecks: ContractPriceCheck[]
  shippingNotices?: { id: string; reference: string | null; shipDate: string | null; expectedDate: string | null; carrierName: string | null; trackingNumber: string | null; notes: string | null; status: string; lines: { poLineId: string; description: string; qty: number }[]; createdAt: string }[]
  lines: PurchaseOrderLineDetail[]
  goodsReceipts: { id: string; warehouseId?: string | null; receivedAt: string; notes: string | null; receivedBy: { name: string }; lines: { poLineId: string; qtyReceived: string; condition: string | null; lotNumber?: string | null; expiryDate?: string | null; qcStatus?: string; qtyAccepted?: string | null; qtyRejected?: string | null }[] }[]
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

export function useUpdatePurchaseOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PurchaseOrderInput) => apiFetch(`/api/v1/purchase-orders/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  })
}

export function useSendPurchaseOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/purchase-orders/${id}/send`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }),
  })
}

export function useAcknowledgePurchaseOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: AcknowledgePoInput) =>
      apiFetch(`/api/v1/purchase-orders/${id}/acknowledge`, { method: "POST", body: JSON.stringify(data) }),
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
