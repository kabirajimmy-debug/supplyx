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
  supplier: { name: string }
}

export function useContracts() {
  return useSuspenseQuery({
    queryKey: ["contracts"],
    queryFn: () => apiFetch<{ contracts: ContractListItem[] }>("/api/v1/contracts"),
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
    mutationFn: (data: ContractInput) => apiFetch("/api/v1/contracts", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["contracts"] }),
  })
}
