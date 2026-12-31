"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface SuperAdminAuditRow {
  id: string
  orgName: string
  userName: string
  action: string
  entityType: string
  entityId: string
  createdAt: string
}

export function useSuperAdminAudit() {
  return useSuspenseQuery({
    queryKey: ["superadmin", "audit"],
    queryFn: () => apiFetch<{ logs: SuperAdminAuditRow[] }>("/api/v1/superadmin/audit"),
  })
}
