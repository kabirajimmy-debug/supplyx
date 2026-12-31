"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { MaintenancePlanInput } from "@/lib/validations/maintenance-plans"

export interface MaintenancePlanListItem {
  id: string
  name: string
  frequencyType: string
  frequencyDays: number | null
  frequencyUsage: number | null
  usageUnit: string | null
  priority: string
  active: boolean
  lastGeneratedAt: string | null
  nextDueAt: string | null
  equipment: { name: string; assetNumber: string | null }
  technician: { name: string } | null
}

export function useMaintenancePlans() {
  return useSuspenseQuery({
    queryKey: ["maintenance-plans"],
    queryFn: () => apiFetch<{ plans: MaintenancePlanListItem[] }>("/api/v1/maintenance-plans"),
  })
}

export function useCreateMaintenancePlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: MaintenancePlanInput) => apiFetch("/api/v1/maintenance-plans", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["maintenance-plans"] }),
  })
}

export function useRunPmGeneration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<{ count: number }>("/api/v1/maintenance-plans/generate", { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["maintenance-plans"] })
      queryClient.invalidateQueries({ queryKey: ["work-orders"] })
    },
  })
}
