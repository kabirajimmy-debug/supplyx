"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface AdminUserListItem {
  id: string
  name: string
  email: string
  status: string
  createdAt: string
  role: { id: string; name: string } | null
}

export function useAdminUsers() {
  return useSuspenseQuery({ queryKey: ["admin-users"], queryFn: () => apiFetch<{ users: AdminUserListItem[] }>("/api/v1/admin/users") })
}

export function useInviteAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; email: string; roleId: string }) =>
      apiFetch<{ inviteUrl: string; emailSent: boolean }>("/api/v1/admin/users", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
  })
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; status?: "active" | "suspended"; roleId?: string }) =>
      apiFetch(`/api/v1/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
  })
}
