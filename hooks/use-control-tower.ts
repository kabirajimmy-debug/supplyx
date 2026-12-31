"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface ControlTowerKpis {
  totalSpend: number
  openPOs: number
  delayedPOs: number
  activeShipments: number
  delayedShipments: number
  inventoryValue: number
  stockouts: number
  avgQualityScore: number | null
  avgDeliveryScore: number | null
  avgRiskScore: number | null
  avgLeadTimeDays: number | null
  onTimeDeliveryPercent: number | null
  customsExceptions: number
}

export function useControlTower() {
  return useSuspenseQuery({ queryKey: ["control-tower"], queryFn: () => apiFetch<ControlTowerKpis>("/api/v1/control-tower") })
}
