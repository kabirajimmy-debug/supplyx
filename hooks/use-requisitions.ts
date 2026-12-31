"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { RequisitionInput } from "@/lib/validations/procurement"

export function useRequisitions() {
  return useSuspenseQuery({
    queryKey: ["requisitions"],
    queryFn: () => apiFetch<{ requisitions: RequisitionListItem[] }>("/api/v1/requisitions"),
  })
}

export function useRequisition(id: string) {
  return useSuspenseQuery({
    queryKey: ["requisitions", id],
    queryFn: () => apiFetch<RequisitionDetail>(`/api/v1/requisitions/${id}`),
  })
}

export interface RequisitionListItem {
  id: string
  status: string
  department: string | null
  currency: string
  createdAt: string
  requestedBy: { name: string }
  lines: { id: string; description: string; qty: string; targetPrice: string | null }[]
}

export interface RequisitionDetail extends RequisitionListItem {
  justification: string | null
  requestedBy: { name: string; email: string }
  lines: { id: string; description: string; qty: string; uom: string; targetPrice: string | null; product: { name: string; sku: string } | null }[]
  rfqs: { id: string; title: string; status: string }[]
  approval: {
    id: string
    status: string
    currentStep: number
    decisions: { id: string; stepIndex: number; decision: string; note: string | null; createdAt: string }[]
  } | null
}

export function useCreateRequisition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: RequisitionInput) => apiFetch("/api/v1/requisitions", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["requisitions"] }),
  })
}

export function useSubmitRequisition(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/requisitions/${id}/submit`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["requisitions"] }),
  })
}

export function useDecideRequisition(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { decision: "APPROVED" | "REJECTED"; note?: string }) =>
      apiFetch(`/api/v1/requisitions/${id}/decide`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["requisitions"] }),
  })
}
