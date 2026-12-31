"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface SuperAdminUserRow {
  id: string
  name: string
  email: string
  status: string
  isSuperAdmin: boolean
  createdAt: string
  org: { id: string; name: string } | null
  role: { name: string } | null
}

export function useSuperAdminUsers() {
  return useSuspenseQuery({
    queryKey: ["superadmin", "users"],
    queryFn: () => apiFetch<{ users: SuperAdminUserRow[] }>("/api/v1/superadmin/users"),
  })
}

export function useUpdateSuperAdminUserStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "active" | "suspended" }) =>
      apiFetch(`/api/v1/superadmin/users/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] }),
  })
}
