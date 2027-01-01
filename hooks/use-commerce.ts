"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { ExchangeRateInput, TaxRateInput } from "@/lib/validations/commerce"

export interface TaxRate {
  id: string
  name: string
  country: string | null
  type: string
  ratePercent: string
  isDefault: boolean
  active: boolean
}

export interface ExchangeRateRow {
  id: string
  currency: string
  rate: number
  rateDate: string
  source: string
}

/** Non-suspending: used inside document forms to offer tax-rate choices. */
export function useTaxRates() {
  return useQuery({
    queryKey: ["settings", "tax-rates"],
    queryFn: () => apiFetch<{ taxRates: TaxRate[] }>("/api/v1/settings/tax-rates"),
  })
}

export function useExchangeRates() {
  return useQuery({
    queryKey: ["settings", "exchange-rates"],
    queryFn: () => apiFetch<{ baseCurrency: string; rates: ExchangeRateRow[] }>("/api/v1/settings/exchange-rates"),
  })
}

export function useSaveTaxRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: TaxRateInput & { id?: string }) =>
      apiFetch(id ? `/api/v1/settings/tax-rates/${id}` : "/api/v1/settings/tax-rates", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings", "tax-rates"] }),
  })
}

export function useDeleteTaxRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/settings/tax-rates/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings", "tax-rates"] }),
  })
}

export function useSaveExchangeRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ExchangeRateInput) => apiFetch("/api/v1/settings/exchange-rates", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings", "exchange-rates"] }),
  })
}

export function useRefreshExchangeRates() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<{ saved: number; date: string }>("/api/v1/settings/exchange-rates/refresh", { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings", "exchange-rates"] }),
  })
}

/** Conversion helper for previews: amount in `currency` → base currency, or null when no rate is known. */
export function toBase(amount: number, currency: string, data: { baseCurrency: string; rates: ExchangeRateRow[] } | undefined) {
  if (!data) return null
  if (currency === data.baseCurrency) return amount
  const r = data.rates.find((x) => x.currency === currency)
  return r ? amount * r.rate : null
}
