"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface CarrierPortalShipment {
  id: string
  status: string
  mode: string
  originPort: string
  destPort: string
  etd: string | null
  eta: string | null
  createdAt: string
  po: { poNumber: string } | null
  containers: { containerNo: string; sealNo: string | null }[]
}

export function useCarrierPortalShipments() {
  return useSuspenseQuery({
    queryKey: ["carrier-portal-shipments"],
    queryFn: () => apiFetch<{ shipments: CarrierPortalShipment[] }>("/api/v1/carrier-portal/shipments"),
  })
}

export interface CarrierPortalShipmentDetail extends CarrierPortalShipment {
  trackingRef: string | null
  po: { poNumber: string; supplier: { name: string } } | null
  milestones: { id: string; status: string; location: string | null; note: string | null; createdAt: string }[]
  documents: { id: string; type: string; fileUrl: string; fileName: string }[]
  checkpoints: { id: string; lat: number; lng: number; note: string | null; recordedAt: string }[]
  proofOfDelivery: { id: string; signatureDataUrl: string; signedByName: string | null; photoUrl: string | null; quantityDelivered: string | null; damageNotes: string | null; recordedAt: string } | null
}

export function useCarrierPortalShipment(id: string) {
  return useSuspenseQuery({
    queryKey: ["carrier-portal-shipments", id],
    queryFn: () => apiFetch<CarrierPortalShipmentDetail>(`/api/v1/carrier-portal/shipments/${id}`),
  })
}

export function useCarrierPortalAdvance(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/carrier-portal/shipments/${id}/advance`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carrier-portal-shipments", id] })
      queryClient.invalidateQueries({ queryKey: ["carrier-portal-shipments"] })
    },
  })
}

export interface CarrierPortalTransportJob {
  id: string
  jobNumber: string | null
  cargoDescription: string
  weightTonnes: number | null
  originLocation: string
  destLocation: string
  requiredByDate: string | null
  status: string
  quotes: { id: string; price: string; currency: string; etaDays: number | null; status: string }[]
  proofOfDelivery: { id: string } | null
}

export interface ProofOfDeliveryPayload {
  signatureDataUrl: string
  signedByName?: string
  photoUrl?: string
  gpsLat?: number
  gpsLng?: number
  quantityDelivered?: string
  damageNotes?: string
}

export function useLogCheckpoint(shipmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { lat: number; lng: number; note?: string }) =>
      apiFetch(`/api/v1/carrier-portal/shipments/${shipmentId}/checkpoint`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carrier-portal-shipments", shipmentId] }),
  })
}

export function useRecordShipmentPod(shipmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProofOfDeliveryPayload) => apiFetch(`/api/v1/carrier-portal/shipments/${shipmentId}/pod`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carrier-portal-shipments", shipmentId] })
      queryClient.invalidateQueries({ queryKey: ["carrier-portal-shipments"] })
    },
  })
}

export function useRecordTransportJobPod(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProofOfDeliveryPayload) => apiFetch(`/api/v1/carrier-portal/transport-jobs/${jobId}/pod`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carrier-portal-transport-jobs"] }),
  })
}

export function useCarrierPortalTransportJobs() {
  return useSuspenseQuery({
    queryKey: ["carrier-portal-transport-jobs"],
    queryFn: () => apiFetch<{ jobs: CarrierPortalTransportJob[] }>("/api/v1/carrier-portal/transport-jobs"),
  })
}

export function useSubmitTransportQuote(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { price: number; currency: string; etaDays?: number; notes?: string }) =>
      apiFetch(`/api/v1/carrier-portal/transport-jobs/${jobId}/quote`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carrier-portal-transport-jobs"] }),
  })
}
