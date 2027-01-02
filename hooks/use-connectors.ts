"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export type EfrisSettings = {
  enabled: boolean
  environment: "TEST" | "PRODUCTION"
  endpointUrl: string | null
  tin: string | null
  deviceNo: string | null
  branchId: string | null
  lastCheckedAt: string | null
  lastCheckResult: string | null
}
export type FiscalSubmissionRow = { id: string; invoiceId: string | null; interfaceCode: string; status: string; returnCode: string | null; message: string | null; createdAt: string }

export function useEfrisSettings() {
  return useQuery({ queryKey: ["integrations", "efris"], queryFn: () => apiFetch<{ settings: EfrisSettings | null; recent: FiscalSubmissionRow[] }>("/api/v1/integrations/efris") })
}
export function useSaveEfris() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<EfrisSettings, "lastCheckedAt" | "lastCheckResult">) => apiFetch("/api/v1/integrations/efris", { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["integrations", "efris"] }),
  })
}
export function useTestEfris() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<{ ok: boolean; result: string }>("/api/v1/integrations/efris", { method: "POST" }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["integrations", "efris"] }),
  })
}
export function useSubmitToEfris(invoiceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/sales-invoices/${invoiceId}/efris`, { method: "POST" }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["sales-invoices"] })
      qc.invalidateQueries({ queryKey: ["integrations", "efris"] })
    },
  })
}

export type MobileMoneyProvider = "MTN_MOMO" | "AIRTEL_MONEY"
export type MobileMoneySettings = {
  provider: MobileMoneyProvider
  enabled: boolean
  environment: "SANDBOX" | "PRODUCTION"
  baseUrl: string | null
  targetEnvironment: string | null
  country: string
  currency: string
  hasCredentials: boolean
  callbackUrl: string
}
export type MobileMoneyCredentials = { apiUser?: string; apiKey?: string; subscriptionKey?: string; clientId?: string; clientSecret?: string }

export function useMobileMoneySettings() {
  return useQuery({ queryKey: ["integrations", "mobile-money"], queryFn: () => apiFetch<{ canStoreSecrets: boolean; integrations: MobileMoneySettings[] }>("/api/v1/integrations/mobile-money") })
}
export function useSaveMobileMoney() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<MobileMoneySettings, "hasCredentials" | "callbackUrl"> & { credentials?: MobileMoneyCredentials }) =>
      apiFetch("/api/v1/integrations/mobile-money", { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["integrations", "mobile-money"] }),
  })
}

export type MobileMoneyRequestRow = {
  id: string
  provider: MobileMoneyProvider
  amount: string
  currency: string
  msisdn: string
  status: string
  reason: string | null
  paymentId: string | null
  requestedByName: string | null
  createdAt: string
  completedAt: string | null
}
export function useInvoiceMobileMoney(invoiceId: string) {
  return useQuery({
    queryKey: ["mobile-money", invoiceId],
    queryFn: () => apiFetch<{ requests: MobileMoneyRequestRow[]; providers: { provider: MobileMoneyProvider; environment: string }[] }>(`/api/v1/sales-invoices/${invoiceId}/mobile-money`),
  })
}
export function useRequestMobileMoney(invoiceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { provider: MobileMoneyProvider; msisdn: string; amount: number }) =>
      apiFetch<MobileMoneyRequestRow>(`/api/v1/sales-invoices/${invoiceId}/mobile-money`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mobile-money", invoiceId] }),
  })
}
export function useRefreshMobileMoney(invoiceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (requestId: string) => apiFetch<MobileMoneyRequestRow | null>(`/api/v1/mobile-money/${requestId}`, { method: "POST" }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["mobile-money", invoiceId] })
      qc.invalidateQueries({ queryKey: ["sales-invoices"] })
    },
  })
}
