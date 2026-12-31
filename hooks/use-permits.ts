"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { TradePermitInput } from "@/lib/validations/logistics"

export interface TradePermit {
  id: string
  type: string
  permitNumber: string | null
  issuingAuthority: string | null
  issueDate: string | null
  expiryDate: string | null
  fileUrl: string | null
  fileName: string | null
  notes: string | null
  product: { id: string; name: string; sku: string } | null
  shipment: { id: string; referenceNumber: string | null } | null
}

export function usePermits() {
  return useSuspenseQuery({
    queryKey: ["permits"],
    queryFn: () => apiFetch<{ permits: TradePermit[] }>("/api/v1/permits"),
  })
}

export function useCreatePermit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TradePermitInput) => apiFetch("/api/v1/permits", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["permits"] }),
  })
}

export function useDeletePermit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/permits/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["permits"] }),
  })
}
