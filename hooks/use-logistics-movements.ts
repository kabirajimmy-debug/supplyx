"use client"

import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { Movement, MovementInsight, MovementLane } from "@/app/api/v1/logistics/movements/route"

export type { Movement, MovementInsight, MovementLane, MovementPoint, MovementState } from "@/app/api/v1/logistics/movements/route"

export interface MovementsResponse {
  movements: Movement[]
  lanes: MovementLane[]
  insights: MovementInsight[]
  unlocated: { id: string; reference: string; href: string }[]
  summary: {
    tracked: number
    active: number
    moving: number
    delayed: number
    onSchedulePercent: number | null
    avgDaysLate: number
    countries: number
    lanes: number
    distanceKm: number
    gpsTracked: number
  }
  serverTime: string
}

/** The live movements feed — re-polled every 30 s so positions and delays stay current while the board is open. */
export function useLogisticsMovements() {
  return useQuery({
    queryKey: ["logistics", "movements"],
    queryFn: () => apiFetch<MovementsResponse>("/api/v1/logistics/movements"),
    refetchInterval: 30_000,
    staleTime: 10_000,
  })
}
