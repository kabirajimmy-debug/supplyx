"use client"

import { useMutation, useQueryClient, useSuspenseQuery, useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface AdminRole {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: string[]
}

export function useAdminRoles() {
  return useSuspenseQuery({ queryKey: ["admin-roles"], queryFn: () => apiFetch<{ roles: AdminRole[] }>("/api/v1/admin/roles") })
}

/** Non-suspending variant for the invite-user dialog's role picker. */
export function useAdminRolesOptions() {
  return useQuery({ queryKey: ["admin-roles"], queryFn: () => apiFetch<{ roles: AdminRole[] }>("/api/v1/admin/roles") })
}

export function useCreateAdminRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; description?: string; permissions: string[] }) =>
      apiFetch<{ role: AdminRole }>("/api/v1/admin/roles", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-roles"] }),
  })
}
