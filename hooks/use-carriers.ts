"use client"

import { useMutation, useQueryClient, useSuspenseQuery, useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type {
  CarrierInput,
  InviteCarrierUserInput,
  CarrierDocumentInput,
  CarrierRateInput,
} from "@/lib/validations/logistics"

export interface CarrierContact {
  id: string
  name: string
  title: string | null
  email: string | null
  phone: string | null
  isPrimary: boolean
  isEmergency: boolean
}

export interface CarrierListItem {
  id: string
  carrierCode: string | null
  name: string
  tradingName: string | null
  carrierType: string | null
  scacCode: string | null
  country: string | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  status: string
  rating: number | null
  _count: { shipments: number; users: number; documents: number }
}

export function useCarriers() {
  return useSuspenseQuery({
    queryKey: ["carriers"],
    queryFn: () => apiFetch<{ carriers: CarrierListItem[] }>("/api/v1/carriers"),
  })
}

/** Non-suspense — used for optional dropdown options where the carrier list shouldn't block the page. */
export function useCarrierOptions() {
  return useQuery({
    queryKey: ["carriers"],
    queryFn: () => apiFetch<{ carriers: CarrierListItem[] }>("/api/v1/carriers"),
  })
}

export function useCreateCarrier() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CarrierInput) => apiFetch("/api/v1/carriers", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carriers"] }),
  })
}

export function useUpdateCarrier(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CarrierInput) => apiFetch(`/api/v1/carriers/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carriers"] })
      queryClient.invalidateQueries({ queryKey: ["carriers", id] })
    },
  })
}

export interface CarrierDocument {
  id: string
  type: string
  documentNumber: string | null
  issueDate: string | null
  expiryDate: string | null
  fileUrl: string | null
  fileName: string | null
  createdAt: string
}

export interface CarrierRate {
  id: string
  originLocation: string
  destLocation: string
  vehicleType: string | null
  rate: string
  currency: string
  createdAt: string
}

export interface CarrierPerformance {
  totalShipments: number
  deliveredShipments: number
  onTimePercent: number | null
  avgTransitDays: number | null
}

export interface CarrierDetail extends CarrierListItem {
  taxId: string | null
  website: string | null
  emergencyPhone: string | null
  city: string | null
  physicalAddress: string | null
  postalAddress: string | null
  latitude: number | null
  longitude: number | null
  operatingRegions: string[]
  transportModes: string[]
  vehicleTypes: string[]
  numberOfVehicles: number | null
  maxCapacityTonnes: string | null
  cargoTypesAccepted: string[]
  dangerousGoods: boolean
  refrigerated: boolean
  oversizedCargo: boolean
  crossBorder: boolean
  gpsTrackingCapability: boolean
  defaultCurrency: string | null
  paymentTerms: string | null
  creditTerms: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  contacts: CarrierContact[]
  documents: CarrierDocument[]
  rates: CarrierRate[]
  performance: CarrierPerformance
  shipments: { id: string; status: string; originPort: string; destPort: string; po: { poNumber: string } | null }[]
  users: { id: string; name: string; email: string; status: string }[]
}

export function useCarrier(id: string) {
  return useSuspenseQuery({
    queryKey: ["carriers", id],
    queryFn: () => apiFetch<CarrierDetail>(`/api/v1/carriers/${id}`),
  })
}

export function useInviteCarrierUser(carrierId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: InviteCarrierUserInput) =>
      apiFetch<{ invitedUserId: string; inviteUrl: string; emailSent: boolean }>(`/api/v1/carriers/${carrierId}/invite-user`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carriers", carrierId] }),
  })
}

export function useAssignCarrier(shipmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (carrierId: string | null) =>
      apiFetch(`/api/v1/shipments/${shipmentId}`, { method: "PATCH", body: JSON.stringify({ carrierId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", shipmentId] }),
  })
}

export function useAddCarrierDocument(carrierId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CarrierDocumentInput) =>
      apiFetch(`/api/v1/carriers/${carrierId}/documents`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carriers", carrierId] }),
  })
}

export function useDeleteCarrierDocument(carrierId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (docId: string) => apiFetch(`/api/v1/carriers/${carrierId}/documents/${docId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carriers", carrierId] }),
  })
}

export function useAddCarrierRate(carrierId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CarrierRateInput) =>
      apiFetch(`/api/v1/carriers/${carrierId}/rates`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carriers", carrierId] }),
  })
}

export function useDeleteCarrierRate(carrierId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (rateId: string) => apiFetch(`/api/v1/carriers/${carrierId}/rates/${rateId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carriers", carrierId] }),
  })
}
