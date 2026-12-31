"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface CustomsDashboard {
  statusCounts: Record<string, number>
  totalShipmentsTracked: number
  alerts: {
    needsAttention: { id: string; referenceNumber: string | null; customsStatus: string | null; eta: string | null }[]
    missingHsCode: { id: string; referenceNumber: string | null; customsStatus: string | null }[]
    missingWeight: { id: string; referenceNumber: string | null; customsStatus: string | null }[]
    expiringCarrierDocuments: {
      carrierId: string
      carrierName: string
      documentId: string
      type: string
      expiryDate: string | null
      status: "expiring_soon" | "expired"
    }[]
    expiringPermits: {
      id: string
      type: string
      permitNumber: string | null
      expiryDate: string | null
      shipmentId: string | null
      productId: string | null
      status: "expiring_soon" | "expired"
    }[]
  }
  declarationStats: {
    total: number
    byStatus: Record<string, number>
    onHold: number
    totalDuty: number
    totalTaxes: number
  }
}

export function useCustomsDashboard() {
  return useSuspenseQuery({
    queryKey: ["customs-dashboard"],
    queryFn: () => apiFetch<CustomsDashboard>("/api/v1/customs/dashboard"),
  })
}
