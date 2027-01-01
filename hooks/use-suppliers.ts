"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { SupplierInput } from "@/lib/validations/supplier"

export interface SupplierListParams {
  page?: number
  pageSize?: number
  status?: string
  q?: string
}

function suppliersQueryKey(params: SupplierListParams = {}) {
  return ["suppliers", params] as const
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useSuppliers(params: SupplierListParams = {}) {
  const search = new URLSearchParams()
  if (params.page) search.set("page", String(params.page))
  if (params.pageSize) search.set("pageSize", String(params.pageSize))
  if (params.status) search.set("status", params.status)
  if (params.q) search.set("q", params.q)

  return useSuspenseQuery({
    queryKey: suppliersQueryKey(params),
    queryFn: () => apiFetch<{ suppliers: SupplierListItem[]; total: number }>(`/api/v1/suppliers?${search.toString()}`),
  })
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useSupplier(id: string) {
  return useSuspenseQuery({
    queryKey: ["suppliers", id],
    queryFn: () => apiFetch<SupplierDetail>(`/api/v1/suppliers/${id}`),
  })
}

export interface SupplierListItem {
  id: string
  name: string
  country: string
  status: string
  riskScore: number
  qualityScore: number
  deliveryScore: number
  createdAt: string
  contacts: { id: string; name: string; isPrimary: boolean }[]
  _count: { products: number }
}

export interface SupplierDetail extends SupplierListItem {
  address: string | null
  website: string | null
  moq: number | null
  leadTimeDays: number | null
  incoterms: string | null
  currency: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  bankSwiftCode: string | null
  bankCountry: string | null
  bankIban: string | null
  paymentTerms: string | null
  notes: string | null
  documents: { id: string; type: string; fileUrl: string; fileName: string; status: string }[]
  certifications: { id: string; name: string; issuingBody: string | null; expiryDate: string | null }[]
  products: { id: string; sku: string; name: string; status: string }[]
}

/** Non-suspending — for populating a <select> without blocking the whole page. */
export function useSuppliersOptions() {
  return useQuery({
    queryKey: ["suppliers", "options"],
    queryFn: () => apiFetch<{ suppliers: SupplierListItem[] }>("/api/v1/suppliers?pageSize=200"),
  })
}

export function useCreateSupplier() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SupplierInput) =>
      apiFetch("/api/v1/suppliers", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] })
    },
  })
}

export function useUpdateSupplier(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SupplierInput) =>
      apiFetch(`/api/v1/suppliers/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] })
    },
  })
}

export function useTransitionSupplier(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { status: string; note?: string }) =>
      apiFetch(`/api/v1/suppliers/${id}/transition`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] })
    },
  })
}
