"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface ActionCenterAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

export function useActionCenter() {
  return useSuspenseQuery({
    queryKey: ["control-tower", "action-center"],
    queryFn: () => apiFetch<{ alerts: ActionCenterAlert[] }>("/api/v1/control-tower/action-center"),
  })
}
