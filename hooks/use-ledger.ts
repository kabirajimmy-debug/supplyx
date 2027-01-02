"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { JournalInput } from "@/lib/validations/ledger"

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE"
export interface Account {
  code: string
  name: string
  type: AccountType
  system: boolean
}
export interface BalanceRow {
  code: string
  name: string
  type: AccountType
  debit: number
  credit: number
  balance: number
}
export interface TrialBalance {
  currency: string
  missingRates: string[]
  rows: BalanceRow[]
  totalDebit: number
  totalCredit: number
}
export interface ProfitAndLoss {
  currency: string
  missingRates: string[]
  income: BalanceRow[]
  costOfSales: BalanceRow[]
  expenses: BalanceRow[]
  revenue: number
  cogs: number
  grossProfit: number
  grossMargin: number | null
  operatingExpenses: number
  netProfit: number
}
export interface BalanceSheet {
  currency: string
  missingRates: string[]
  assets: BalanceRow[]
  liabilities: BalanceRow[]
  equity: BalanceRow[]
  earnings: number
  totalAssets: number
  totalLiabilities: number
  totalEquity: number
  balanced: boolean
}
export interface LedgerReport {
  currency: string
  account: Account
  opening: number
  closing: number
  lines: { date: string; source: string; reference: string; memo: string; href: string | null; debit: number; credit: number; balance: number }[]
}
export type AgeBucket = "current" | "d1_30" | "d31_60" | "d61_90" | "d90plus"
export interface AgeingReport {
  currency: string
  totals: Record<AgeBucket, number>
  total: number
  parties: {
    partyId: string
    party: string
    total: number
    buckets: Record<AgeBucket, number>
    documents: { id: string; number: string; date: string; due: string; currency: string; open: number; base: number; bucket: AgeBucket; daysOverdue: number; href: string }[]
  }[]
}

export function reportUrl(params: Record<string, string | undefined>, csv = false) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v)
  if (csv) q.set("format", "csv")
  return `/api/v1/finance/reports?${q.toString()}`
}

export function useFinanceReport<T>(params: Record<string, string | undefined>, enabled = true) {
  return useQuery({ queryKey: ["finance-report", params], queryFn: () => apiFetch<T>(reportUrl(params)), placeholderData: keepPreviousData, enabled })
}

export function useAccounts() {
  return useQuery({ queryKey: ["ledger-accounts"], queryFn: () => apiFetch<{ accounts: Account[] }>("/api/v1/finance/accounts") })
}

export function useCreateAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { code: string; name: string; type: AccountType }) => apiFetch("/api/v1/finance/accounts", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ledger-accounts"] }),
  })
}

export interface JournalRecord {
  id: string
  entryNumber: string
  date: string
  memo: string
  reference: string | null
  status: string
  createdBy: { name: string }
  lines: { id: string; accountCode: string; description: string | null; debit: string; credit: string }[]
}

export function useJournals() {
  return useQuery({ queryKey: ["journals"], queryFn: () => apiFetch<{ entries: JournalRecord[] }>("/api/v1/finance/journals") })
}

export function useCreateJournal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: JournalInput) => apiFetch<JournalRecord>("/api/v1/finance/journals", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journals"] })
      qc.invalidateQueries({ queryKey: ["finance-report"] })
    },
  })
}

export function useReverseJournal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<JournalRecord>(`/api/v1/finance/journals/${id}/reverse`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journals"] })
      qc.invalidateQueries({ queryKey: ["finance-report"] })
    },
  })
}
