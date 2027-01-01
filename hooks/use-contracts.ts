"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { ContractInput } from "@/lib/validations/procurement"

export interface ContractListItem {
  id: string
  title: string
  type: string
  status: string
  startDate: string
  endDate: string
  value: string | null
  currency: string | null
  supplierId: string
  contractNumber: string | null
  autoRenew: boolean
  noticePeriodDays: number | null
  version: number
  supplier: { name: string }
  _count: { items: number; purchaseOrders: number }
}

export interface ContractDetail extends Omit<ContractListItem, "supplier" | "_count"> {
  terms: string | null
  ownerName: string | null
  paymentTerms: string | null
  incoterm: string | null
  incotermLocation: string | null
  governingLaw: string | null
  jurisdiction: string | null
  disputeResolution: string | null
  renewalTermMonths: number | null
  priceAdjustment: string | null
  liabilityCap: string | null
  penaltyClause: string | null
  serviceLevels: string | null
  buyerSignatoryName: string | null
  buyerSignatoryTitle: string | null
  supplierSignatoryName: string | null
  supplierSignatoryTitle: string | null
  signedAt: string | null
  documentUrl: string | null
  documentName: string | null
  createdAt: string
  committedSpend: number
  supplier: {
    id: string
    name: string
    country: string
    address: string | null
    taxId: string | null
    contacts: { name: string; email: string | null; phone: string | null }[]
  }
  items: {
    id: string
    productId: string | null
    description: string
    unitPrice: string
    uom: string | null
    minQty: string | null
    maxQty: string | null
    leadTimeDays: number | null
    product: { sku: string; name: string } | null
  }[]
  purchaseOrders: { id: string; poNumber: string; status: string; currency: string; createdAt: string }[]
}

export function useContracts() {
  return useSuspenseQuery({
    queryKey: ["contracts"],
    queryFn: () => apiFetch<{ contracts: ContractListItem[] }>("/api/v1/contracts"),
  })
}

export function useContract(id: string) {
  return useSuspenseQuery({
    queryKey: ["contracts", id],
    queryFn: () => apiFetch<ContractDetail>(`/api/v1/contracts/${id}`),
  })
}

/** Non-suspending — for populating a <select>. */
export function useContractsOptions() {
  return useQuery({
    queryKey: ["contracts", "options"],
    queryFn: () => apiFetch<{ contracts: ContractListItem[] }>("/api/v1/contracts"),
  })
}

export function useCreateContract() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ContractInput) => apiFetch<{ id: string }>("/api/v1/contracts", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["contracts"] }),
  })
}

export function useUpdateContract(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ContractInput) => apiFetch(`/api/v1/contracts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["contracts"] }),
  })
}

export function useContractAction(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: "activate" | "terminate" | "renew") =>
      apiFetch(`/api/v1/contracts/${id}/status`, { method: "POST", body: JSON.stringify({ action }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["contracts"] }),
  })
}
