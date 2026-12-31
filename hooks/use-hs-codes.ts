"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { HsCodeInput } from "@/lib/validations/logistics"

export interface HsCode {
  id: string
  code: string
  description: string
  dutyRatePercent: string | null
  vatRatePercent: string | null
  exciseRatePercent: string | null
  requiredPermits: string | null
  importRestrictions: string | null
}

export function useHsCodes() {
  return useSuspenseQuery({
    queryKey: ["hs-codes"],
    queryFn: () => apiFetch<{ hsCodes: HsCode[] }>("/api/v1/hs-codes"),
  })
}

/** Non-suspending — for populating a datalist/<select> without blocking the whole page, e.g. an HS-code autofill on a line item. */
export function useHsCodesOptions() {
  return useQuery({
    queryKey: ["hs-codes"],
    queryFn: () => apiFetch<{ hsCodes: HsCode[] }>("/api/v1/hs-codes"),
  })
}

export function useCreateHsCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: HsCodeInput) => apiFetch("/api/v1/hs-codes", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["hs-codes"] }),
  })
}

export function useUpdateHsCode(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<HsCodeInput>) => apiFetch(`/api/v1/hs-codes/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["hs-codes"] }),
  })
}

export function useDeleteHsCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/hs-codes/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["hs-codes"] }),
  })
}

export interface HsCodeLookupResult {
  htsno: string
  description: string
  indent: number
  generalRate: string | null
  specialRate: string | null
  otherRate: string | null
  units: string[]
}

/** Live search against the real USITC Harmonized Tariff Schedule — plain (non-suspending) query, same reasoning as every other live-search hook: filters change on every keystroke. */
export function useHsCodeLookup(query: string) {
  return useQuery({
    queryKey: ["hs-codes", "lookup", query],
    queryFn: () => apiFetch<{ results: HsCodeLookupResult[] }>(`/api/v1/hs-codes/lookup?q=${encodeURIComponent(query)}`),
    enabled: query.trim().length >= 2,
  })
}
