"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { InspectionInput, CorrectiveActionInput } from "@/lib/validations/quality"

export interface InspectionListItem {
  id: string
  type: string
  referenceType: string
  referenceId: string
  result: string
  notes: string | null
  createdAt: string
  inspectedBy: { name: string }
  nonConformances: { id: string }[]
}

export interface NonConformanceListItem {
  id: string
  severity: string
  description: string
  status: string
  createdAt: string
  supplier: { name: string } | null
  product: { name: string; sku: string } | null
  correctiveActions: { id: string; description: string; status: string; assignedTo: { name: string } | null }[]
}

export function useInspections() {
  return useSuspenseQuery({
    queryKey: ["inspections"],
    queryFn: () => apiFetch<{ inspections: InspectionListItem[] }>("/api/v1/inspections"),
  })
}

export function useNonConformances() {
  return useSuspenseQuery({
    queryKey: ["non-conformances"],
    queryFn: () => apiFetch<{ nonConformances: NonConformanceListItem[] }>("/api/v1/non-conformances"),
  })
}

export function useCreateInspection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: InspectionInput) => apiFetch("/api/v1/inspections", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inspections"] })
      queryClient.invalidateQueries({ queryKey: ["non-conformances"] })
      queryClient.invalidateQueries({ queryKey: ["suppliers"] })
    },
  })
}

export function useAddCorrectiveAction(nonConformanceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CorrectiveActionInput) =>
      apiFetch(`/api/v1/non-conformances/${nonConformanceId}/corrective-actions`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["non-conformances"] }),
  })
}
