"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { CustomerReturnFormInput, SupplierReturnFormInput } from "@/lib/validations/returns"

export interface CustomerReturnListItem {
  id: string
  returnNumber: string
  status: string
  reason: string
  createdAt: string
  customer: { name: string }
  salesOrder: { id: string; orderNumber: string }
  lines: { qty: string }[]
  creditNoteId: string | null
}
export interface CustomerReturnDetail extends Omit<CustomerReturnListItem, "lines"> {
  notes: string | null
  receivedAt: string | null
  customer: { id: string; name: string }
  warehouse: { id: string; name: string }
  createdBy: { name: string }
  creditNote: { id: string; invoiceNumber: string; status: string; total: string; currency: string } | null
  lines: { id: string; description: string; qty: string; uom: string | null; condition: string; lotNumber: string | null; unitCost: string | null; productId: string | null }[]
}
export interface SupplierReturnListItem {
  id: string
  returnNumber: string
  status: string
  reason: string
  createdAt: string
  supplier: { name: string }
  po: { id: string; poNumber: string }
  lines: { qty: string; unitCost: string | null }[]
}
export interface SupplierReturnDetail extends Omit<SupplierReturnListItem, "lines"> {
  notes: string | null
  shippedAt: string | null
  carrierName: string | null
  trackingNumber: string | null
  creditReference: string | null
  creditedAt: string | null
  supplier: { id: string; name: string }
  po: { id: string; poNumber: string; currency: string }
  warehouse: { id: string; name: string }
  createdBy: { name: string }
  lines: { id: string; description: string; qty: string; uom: string | null; fromStatus: string; lotNumber: string | null; unitCost: string | null }[]
}

export function useCustomerReturns() {
  return useSuspenseQuery({ queryKey: ["customer-returns"], queryFn: () => apiFetch<{ returns: CustomerReturnListItem[] }>("/api/v1/customer-returns") })
}
export function useCustomerReturn(id: string) {
  return useSuspenseQuery({ queryKey: ["customer-returns", id], queryFn: () => apiFetch<CustomerReturnDetail>(`/api/v1/customer-returns/${id}`) })
}
export function useCreateCustomerReturn(orderId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CustomerReturnFormInput) => apiFetch<{ id: string; returnNumber: string }>(`/api/v1/sales-orders/${orderId}/returns`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer-returns"] })
      qc.invalidateQueries({ queryKey: ["sales-orders"] })
    },
  })
}
export function useCustomerReturnAction(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (action: "receive" | "credit" | "cancel") => apiFetch<{ id: string; invoiceNumber?: string }>(`/api/v1/customer-returns/${id}`, { method: "POST", body: JSON.stringify({ action }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer-returns"] })
      qc.invalidateQueries({ queryKey: ["sales-orders"] })
      qc.invalidateQueries({ queryKey: ["sales-invoices"] })
    },
  })
}

export function useSupplierReturns() {
  return useSuspenseQuery({ queryKey: ["supplier-returns"], queryFn: () => apiFetch<{ returns: SupplierReturnListItem[] }>("/api/v1/supplier-returns") })
}
export function useSupplierReturn(id: string) {
  return useSuspenseQuery({ queryKey: ["supplier-returns", id], queryFn: () => apiFetch<SupplierReturnDetail>(`/api/v1/supplier-returns/${id}`) })
}
export function useCreateSupplierReturn(poId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SupplierReturnFormInput) => apiFetch<{ id: string; returnNumber: string }>(`/api/v1/purchase-orders/${poId}/returns`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-returns"] })
      qc.invalidateQueries({ queryKey: ["purchase-orders"] })
    },
  })
}
export function useSupplierReturnAction(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { action: "ship" | "credited" | "cancel"; carrierName?: string; trackingNumber?: string; creditReference?: string }) =>
      apiFetch(`/api/v1/supplier-returns/${id}`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-returns"] })
      qc.invalidateQueries({ queryKey: ["purchase-orders"] })
    },
  })
}
