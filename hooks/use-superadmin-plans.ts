"use client"

import { useMutation, useQueryClient, useSuspenseQuery, useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { ModuleKey } from "@/lib/modules"

export interface SubscriptionPlan {
  id: string
  key: string
  name: string
  description: string | null
  monthlyPrice: string | null
  annualPrice: string | null
  maxUsers: number | null
  maxWarehouses: number | null
  maxSuppliers: number | null
  maxProducts: number | null
  maxStorageGb: number | null
  maxApiCallsPerMonth: number | null
  maxTransactionsPerMonth: number | null
  supportLevel: string | null
  modules: string[]
  isActive: boolean
  isDefault: boolean
  createdAt: string
  updatedAt: string
  _count?: { organizations: number }
}

export function useSuperAdminPlans() {
  return useSuspenseQuery({
    queryKey: ["superadmin", "plans"],
    queryFn: () => apiFetch<{ plans: SubscriptionPlan[] }>("/api/v1/superadmin/plans"),
  })
}

/** Non-suspending variant for use inside forms (e.g. the org-creation plan picker) that shouldn't block the whole page on this fetch. */
export function useSuperAdminPlansOptions() {
  return useQuery({
    queryKey: ["superadmin", "plans"],
    queryFn: () => apiFetch<{ plans: SubscriptionPlan[] }>("/api/v1/superadmin/plans"),
  })
}

export function useSuperAdminPlan(id: string) {
  return useSuspenseQuery({
    queryKey: ["superadmin", "plans", id],
    queryFn: () => apiFetch<{ plan: SubscriptionPlan }>(`/api/v1/superadmin/plans/${id}`),
  })
}

export interface PlanInput {
  key: string
  name: string
  description?: string
  monthlyPrice?: number
  annualPrice?: number
  maxUsers?: number
  maxWarehouses?: number
  maxSuppliers?: number
  maxProducts?: number
  maxStorageGb?: number
  maxApiCallsPerMonth?: number
  maxTransactionsPerMonth?: number
  supportLevel?: string
  modules: ModuleKey[]
  isActive: boolean
  isDefault: boolean
}

export function useCreateSuperAdminPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PlanInput) => apiFetch<{ plan: SubscriptionPlan }>("/api/v1/superadmin/plans", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["superadmin", "plans"] }),
  })
}

export function useUpdateSuperAdminPlan(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<PlanInput>) =>
      apiFetch<{ plan: SubscriptionPlan }>(`/api/v1/superadmin/plans/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["superadmin", "plans"] }),
  })
}
