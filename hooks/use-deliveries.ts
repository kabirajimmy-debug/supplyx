"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { DeliveryInput, ProofOfDeliveryInput } from "@/lib/validations/delivery"

export interface DeliveryListItem {
  id: string
  deliveryNumber: string
  status: string
  dispatchedAt: string
  podReceivedBy: string | null
  podReceivedAt: string | null
  customer: { id: string; name: string }
  salesOrder: { id: string; orderNumber: string }
  warehouse: { id: string; name: string }
  _count: { lines: number }
}

export interface DeliveryDetail extends Omit<DeliveryListItem, "customer" | "salesOrder" | "warehouse" | "_count"> {
  salesOrderId: string
  customerId: string
  warehouseId: string
  deliveryAddress: string | null
  carrierName: string | null
  vehicleNumber: string | null
  driverName: string | null
  driverPhone: string | null
  trackingNumber: string | null
  notes: string | null
  podNotes: string | null
  podFileUrl: string | null
  podFileName: string | null
  createdAt: string
  customer: { id: string; name: string; legalName: string | null; country: string; city: string | null; address: string | null; taxId: string | null; phone: string | null; email: string | null; contactName: string | null }
  salesOrder: { id: string; orderNumber: string; customerReference: string | null }
  warehouse: { id: string; name: string; address: string | null; city: string | null; country: string | null }
  lines: { id: string; description: string; qty: string; uom: string | null; lotNumber: string | null; expiryDate: string | null; product: { sku: string } | null }[]
  createdBy: { name: string }
  shipments: { id: string; referenceNumber: string | null; status: string; mode: string }[]
}

const invalidate = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["deliveries"] })
  qc.invalidateQueries({ queryKey: ["sales-orders"] })
  qc.invalidateQueries({ queryKey: ["inventory"] })
  qc.invalidateQueries({ queryKey: ["shipments"] })
}

export function useDeliveries() {
  return useSuspenseQuery({ queryKey: ["deliveries"], queryFn: () => apiFetch<{ deliveries: DeliveryListItem[] }>("/api/v1/deliveries") })
}
export function useDelivery(id: string) {
  return useSuspenseQuery({ queryKey: ["deliveries", id], queryFn: () => apiFetch<DeliveryDetail>(`/api/v1/deliveries/${id}`) })
}
export function useWarehouseOptions() {
  return useQuery({ queryKey: ["warehouses", "options"], queryFn: () => apiFetch<{ warehouses: { id: string; name: string }[] }>("/api/v1/warehouses") })
}
export function useCreateDelivery(orderId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: DeliveryInput) => apiFetch<{ id: string; deliveryNumber: string }>(`/api/v1/sales-orders/${orderId}/deliveries`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useCancelDelivery(id: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => apiFetch(`/api/v1/deliveries/${id}/cancel`, { method: "POST" }), onSuccess: () => invalidate(qc) })
}
export function useRecordPod(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: ProofOfDeliveryInput) => apiFetch(`/api/v1/deliveries/${id}/pod`, { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useCreateShipmentFromDelivery(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (mode: "road" | "sea" | "air" | "rail") => apiFetch<{ id: string }>(`/api/v1/deliveries/${id}/shipment`, { method: "POST", body: JSON.stringify({ mode }) }),
    onSuccess: () => invalidate(qc),
  })
}
