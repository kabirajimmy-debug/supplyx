"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { TransportJobInput, TransportJobDocumentInput } from "@/lib/validations/transport"

export interface TransportJobListItem {
  id: string
  jobNumber: string | null
  cargoDescription: string
  shipmentType: string | null
  weightTonnes: number | null
  originLocation: string
  destLocation: string
  requiredByDate: string | null
  status: string
  pricingMode: string
  currency: string
  bookedCarrier: { name: string } | null
  shipment: { referenceNumber: string | null } | null
  quotes: { id: string; price: string; currency: string; etaDays: number | null; status: string; carrier: { name: string; rating: number | null } }[]
}

export function useTransportJobs() {
  return useSuspenseQuery({ queryKey: ["transport-jobs"], queryFn: () => apiFetch<{ jobs: TransportJobListItem[] }>("/api/v1/transport-jobs") })
}

export interface TransportJobPublicQuote {
  id: string
  companyName: string
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  vehicleType: string | null
  price: string
  currency: string
  etaDays: number | null
  notes: string | null
  status: string
  createdAt: string
}

export interface TransportJobDocument {
  id: string
  type: string
  fileUrl: string
  fileName: string
  createdAt: string
}

export interface TransportJobDetail extends Omit<TransportJobListItem, "quotes"> {
  createdAt: string
  cargoCategory: string | null
  numberOfPackages: number | null
  dimensions: string | null
  volumeCbm: number | null
  dangerousGoods: boolean
  cargoValue: string | null
  cargoValueCurrency: string | null
  originCountry: string | null
  originCity: string | null
  originArea: string | null
  originAddress: string | null
  originContactName: string | null
  originContactPhone: string | null
  pickupDate: string | null
  pickupWindow: string | null
  destCountry: string | null
  destCity: string | null
  destArea: string | null
  destAddress: string | null
  destContactName: string | null
  destContactPhone: string | null
  deliveryDate: string | null
  deliveryWindow: string | null
  vehicleType: string | null
  vehicleCapacityTonnes: number | null
  numberOfVehiclesRequired: number | null
  refrigerationRequired: boolean
  temperatureRangeC: string | null
  liftGateRequired: boolean
  craneRequired: boolean
  specialHandlingRequired: boolean
  escortRequired: boolean
  insuranceRequired: boolean
  budgetAmount: string | null
  priceNegotiable: boolean
  specialInstructions: string | null
  quotes: { id: string; price: string; currency: string; etaDays: number | null; notes: string | null; status: string; carrier: { id: string; name: string; rating: number | null } }[]
  publicQuotes: TransportJobPublicQuote[]
  documents: TransportJobDocument[]
}

export function useTransportJob(id: string) {
  return useSuspenseQuery({ queryKey: ["transport-jobs", id], queryFn: () => apiFetch<TransportJobDetail>(`/api/v1/transport-jobs/${id}`) })
}

export function useCreateTransportJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TransportJobInput) => apiFetch<{ id: string; jobNumber: string | null }>("/api/v1/transport-jobs", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transport-jobs"] }),
  })
}

export function useAcceptTransportQuote(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (quoteId: string) => apiFetch(`/api/v1/transport-jobs/${jobId}/accept`, { method: "POST", body: JSON.stringify({ quoteId }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-jobs"] })
      queryClient.invalidateQueries({ queryKey: ["transport-jobs", jobId] })
    },
  })
}

export interface AcceptPublicQuoteResult {
  notified: boolean
  hasContactEmail: boolean
}

export function useAcceptPublicTransportQuote(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (quoteId: string) =>
      apiFetch<AcceptPublicQuoteResult>(`/api/v1/transport-jobs/${jobId}/public-quotes/${quoteId}/accept`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-jobs"] })
      queryClient.invalidateQueries({ queryKey: ["transport-jobs", jobId] })
    },
  })
}

export interface TransportJobMatch {
  carrierId: string
  carrierName: string
  rating: number | null
  vehicleTypes: string[]
  operatingRegions: string[]
  matchPercent: number
  reasons: string[]
}

export function useTransportJobMatches(jobId: string) {
  return useSuspenseQuery({
    queryKey: ["transport-jobs", jobId, "matches"],
    queryFn: () => apiFetch<{ matches: TransportJobMatch[] }>(`/api/v1/transport-jobs/${jobId}/matches`),
  })
}

export function useAddTransportJobDocument(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TransportJobDocumentInput) =>
      apiFetch(`/api/v1/transport-jobs/${jobId}/documents`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transport-jobs", jobId] }),
  })
}

export function useDeleteTransportJobDocument(jobId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (docId: string) => apiFetch(`/api/v1/transport-jobs/${jobId}/documents/${docId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transport-jobs", jobId] }),
  })
}
