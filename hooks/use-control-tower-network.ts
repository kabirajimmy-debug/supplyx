"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export type NetworkTone = "success" | "warning" | "danger" | "neutral"

export interface NetworkStage {
  id: string
  label: string
  count: number
  tone: NetworkTone
  detail: string
  href: string
}

export function useControlTowerNetwork() {
  return useSuspenseQuery({
    queryKey: ["control-tower", "network"],
    queryFn: () => apiFetch<{ stages: NetworkStage[] }>("/api/v1/control-tower/network"),
  })
}
