"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { SupplierInvoiceInput, BudgetInput } from "@/lib/validations/finance"

export interface SupplierInvoiceListItem {
  id: string
  invoiceNumber: string
  amount: string
  currency: string
  status: string
  dueDate: string | null
  supplier: { name: string }
  po: { poNumber: string } | null
}

export function useSupplierInvoices() {
  return useSuspenseQuery({
    queryKey: ["supplier-invoices"],
    queryFn: () => apiFetch<{ invoices: SupplierInvoiceListItem[] }>("/api/v1/supplier-invoices"),
  })
}

export function useCreateSupplierInvoice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SupplierInvoiceInput) => apiFetch("/api/v1/supplier-invoices", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["supplier-invoices"] }),
  })
}

export interface BudgetRow {
  categoryId: string
  categoryName: string
  period: string
  budgeted: number
  actual: number
}

export function useBudgets(period: string) {
  return useSuspenseQuery({
    queryKey: ["budgets", period],
    queryFn: () => apiFetch<{ period: string; rows: BudgetRow[] }>(`/api/v1/budgets?period=${period}`),
  })
}

export function useSetBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: BudgetInput) => apiFetch("/api/v1/budgets", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["budgets"] }),
  })
}
