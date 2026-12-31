"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { RfqInput, QuotationInput } from "@/lib/validations/procurement"

export function useRfqs() {
  return useSuspenseQuery({
    queryKey: ["rfqs"],
    queryFn: () => apiFetch<{ rfqs: RfqListItem[] }>("/api/v1/rfqs"),
  })
}

export function useRfq(id: string) {
  return useSuspenseQuery({
    queryKey: ["rfqs", id],
    queryFn: () => apiFetch<RfqDetail>(`/api/v1/rfqs/${id}`),
  })
}

export interface RfqListItem {
  id: string
  title: string
  status: string
  dueDate: string | null
  createdAt: string
  invites: { supplier: { name: string } }[]
  _count: { quotations: number }
}

export interface RfqDetail extends RfqListItem {
  deliveryLocation: string | null
  requiredDeliveryDate: string | null
  paymentTermsRequested: string | null
  incoterm: string | null
  quotationValidityDays: number | null
  lines: {
    id: string
    description: string
    specification: string | null
    qty: string
    uom: string
    product: { name: string; sku: string } | null
  }[]
  invites: { id: string; status: string; publicToken: string; emailSentAt: string | null; supplier: { id: string; name: string; country: string } }[]
  quotations: {
    id: string
    status: string
    currency: string
    originInlandCost: string | null
    freightCost: string | null
    insuranceCost: string | null
    dutyCost: string | null
    portChargesCost: string | null
    destinationInlandCost: string | null
    supplier: { id: string; name: string; qualityScore: number; deliveryScore: number; riskScore: number }
    lines: { id: string; rfqLineId: string; unitPrice: string; leadTimeDays: number | null; moq: number | null }[]
    purchaseOrders: { id: string; poNumber: string }[]
  }[]
}

export function useCreateRfq() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: RfqInput) => apiFetch("/api/v1/rfqs", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rfqs"] }),
  })
}

export function useSubmitQuotation(rfqId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: QuotationInput) =>
      apiFetch(`/api/v1/rfqs/${rfqId}/quotations`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rfqs", rfqId] }),
  })
}

export function useAwardRfq(rfqId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (quotationId: string) =>
      apiFetch(`/api/v1/rfqs/${rfqId}/award`, { method: "POST", body: JSON.stringify({ quotationId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rfqs", rfqId] }),
  })
}

export function useSendRfqInvites(rfqId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<{ results: { supplierId: string; sent: boolean }[] }>(`/api/v1/rfqs/${rfqId}/send`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rfqs", rfqId] }),
  })
}
