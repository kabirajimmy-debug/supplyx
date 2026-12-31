"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface MapMarker {
  id: string
  type: "warehouse" | "carrier" | "supplier"
  label: string
  sublabel: string | null
  lat: number
  lng: number
  approximate: boolean
  href: string
}

export interface MapShipmentLine {
  id: string
  label: string
  delayed: boolean
  originLat: number
  originLng: number
  destLat: number
  destLng: number
  href: string
}

export function useControlTowerMap() {
  return useSuspenseQuery({
    queryKey: ["control-tower", "map"],
    queryFn: () => apiFetch<{ markers: MapMarker[]; shipmentLines: MapShipmentLine[] }>("/api/v1/control-tower/map"),
  })
}
