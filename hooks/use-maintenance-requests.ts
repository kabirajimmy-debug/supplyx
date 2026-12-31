"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { MaintenanceRequestInput } from "@/lib/validations/maintenance-requests"

export interface MaintenanceRequestListItem {
  id: string
  title: string
  description: string
  priority: string
  location: string | null
  status: string
  reviewNotes: string | null
  createdAt: string
  equipment: { name: string; assetNumber: string | null } | null
  requester: { name: string }
  reviewedBy: { name: string } | null
}

export function useMaintenanceRequests() {
  return useSuspenseQuery({
    queryKey: ["maintenance-requests"],
    queryFn: () => apiFetch<{ requests: MaintenanceRequestListItem[] }>("/api/v1/maintenance-requests"),
  })
}

export function useCreateMaintenanceRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: MaintenanceRequestInput) => apiFetch("/api/v1/maintenance-requests", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["maintenance-requests"] }),
  })
}

export function useReviewMaintenanceRequest(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { decision: "APPROVED" | "REJECTED"; reviewNotes?: string }) =>
      apiFetch(`/api/v1/maintenance-requests/${id}/review`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["maintenance-requests"] }),
  })
}

export function useConvertMaintenanceRequest(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/maintenance-requests/${id}/convert`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["maintenance-requests"] })
      queryClient.invalidateQueries({ queryKey: ["work-orders"] })
    },
  })
}
