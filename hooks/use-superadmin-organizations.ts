"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export type OrganizationStatus = "PENDING" | "ACTIVE" | "TRIAL" | "SUSPENDED" | "CANCELLED" | "EXPIRED"

export interface SuperAdminOrgListItem {
  id: string
  name: string
  tenantCode: string
  country: string | null
  status: OrganizationStatus
  plan: { id: string; name: string; key: string } | null
  userCount: number
  createdAt: string
  lastActivity: string | null
}

export function useSuperAdminOrganizations() {
  return useSuspenseQuery({
    queryKey: ["superadmin", "organizations"],
    queryFn: () => apiFetch<{ organizations: SuperAdminOrgListItem[] }>("/api/v1/superadmin/organizations"),
  })
}

export interface CreateOrganizationInput {
  name: string
  country?: string
  address?: string
  phone?: string
  email?: string
  taxId?: string
  currency?: string
  status: "ACTIVE" | "TRIAL"
  subscriptionPlanId?: string
  adminName: string
  adminEmail: string
}

export function useCreateSuperAdminOrganization() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateOrganizationInput) =>
      apiFetch<{ organization: { id: string; name: string; tenantCode: string; status: string }; inviteUrl: string; emailSent: boolean }>(
        "/api/v1/superadmin/organizations",
        { method: "POST", body: JSON.stringify(data) }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superadmin", "organizations"] })
      queryClient.invalidateQueries({ queryKey: ["superadmin", "overview"] })
    },
  })
}
