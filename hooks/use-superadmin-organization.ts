"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { OrganizationStatus } from "@/hooks/use-superadmin-organizations"
import type { ModuleKey } from "@/lib/modules"

export interface SuperAdminOrgDetail {
  id: string
  name: string
  tenantCode: string
  country: string | null
  address: string | null
  phone: string | null
  email: string | null
  taxId: string | null
  currency: string
  status: OrganizationStatus
  subscriptionPlan: { id: string; name: string; key: string; modules: string[] } | null
  moduleOverrides: Record<string, boolean>
  entitledModules: string[]
  createdAt: string
}

export interface SuperAdminOrgUser {
  id: string
  name: string
  email: string
  status: string
  isSuperAdmin: boolean
  createdAt: string
  role: { name: string } | null
}

export interface SuperAdminOrgAuditRow {
  id: string
  action: string
  entityType: string
  entityId: string
  userName: string
  createdAt: string
}

export function useSuperAdminOrganization(id: string) {
  return useSuspenseQuery({
    queryKey: ["superadmin", "organizations", id],
    queryFn: () => apiFetch<{ organization: SuperAdminOrgDetail; users: SuperAdminOrgUser[]; auditLogs: SuperAdminOrgAuditRow[] }>(`/api/v1/superadmin/organizations/${id}`),
  })
}

export function useUpdateSuperAdminOrganization(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { status?: OrganizationStatus; subscriptionPlanId?: string | null }) =>
      apiFetch(`/api/v1/superadmin/organizations/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superadmin", "organizations", id] })
      queryClient.invalidateQueries({ queryKey: ["superadmin", "organizations"] })
      queryClient.invalidateQueries({ queryKey: ["superadmin", "overview"] })
    },
  })
}

export function useUpdateSuperAdminOrgModules(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (moduleOverrides: Partial<Record<ModuleKey, boolean>>) =>
      apiFetch(`/api/v1/superadmin/organizations/${id}/modules`, { method: "PATCH", body: JSON.stringify({ moduleOverrides }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["superadmin", "organizations", id] }),
  })
}
