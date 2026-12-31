"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { MaintenanceVendorInput } from "@/lib/validations/vendors"

export interface MaintenanceVendorListItem {
  id: string
  name: string
  contactPerson: string | null
  phone: string | null
  email: string | null
  serviceCategory: string | null
  specialization: string | null
  performanceRating: number | null
  _count: { workOrders: number }
}

export function useVendors() {
  return useSuspenseQuery({ queryKey: ["vendors"], queryFn: () => apiFetch<{ vendors: MaintenanceVendorListItem[] }>("/api/v1/vendors") })
}

export function useVendorOptions() {
  return useQuery({ queryKey: ["vendors"], queryFn: () => apiFetch<{ vendors: MaintenanceVendorListItem[] }>("/api/v1/vendors") })
}

export function useCreateVendor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: MaintenanceVendorInput) => apiFetch("/api/v1/vendors", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["vendors"] }),
  })
}
