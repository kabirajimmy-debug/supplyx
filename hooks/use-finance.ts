"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { SupplierInvoiceInput, BudgetInput } from "@/lib/validations/finance"
import type { PaymentInput } from "@/lib/validations/commerce"

export interface SupplierInvoiceListItem {
  id: string
  invoiceNumber: string
  type: string
  supplierId: string
  amount: string
  amountPaid: string
  withholdingTaxAmount: string | null
  currency: string
  status: string
  invoiceDate: string | null
  dueDate: string | null
  createdAt: string
  supplier: { name: string; country: string }
  po: { id: string; poNumber: string } | null
}

export interface PaymentRow {
  id: string
  amount: string
  currency: string
  paidAt: string
  method: string
  reference: string | null
  notes: string | null
  recordedByName: string | null
}

export interface SupplierInvoiceDetail extends Omit<SupplierInvoiceListItem, "supplier" | "po"> {
  poId: string | null
  creditedInvoiceId: string | null
  receivedDate: string | null
  supplyDate: string | null
  paymentTerms: string | null
  supplierTaxId: string | null
  buyerTaxId: string | null
  subtotal: string | null
  discountAmount: string | null
  taxAmount: string | null
  shippingAmount: string | null
  withholdingTaxPercent: string | null
  exchangeRate: string | null
  paidAt: string | null
  fileUrl: string | null
  fileName: string | null
  notes: string | null
  fiscalDocumentNumber: string | null
  fiscalVerificationCode: string | null
  fiscalDeviceNumber: string | null
  supplier: {
    id: string
    name: string
    country: string
    address: string | null
    taxId: string | null
    bankName: string | null
    bankAccountName: string | null
    bankAccountNumber: string | null
    bankIban: string | null
    bankSwiftCode: string | null
    bankCountry: string | null
  }
  po: { id: string; poNumber: string; currency: string } | null
  lines: {
    id: string
    poLineId: string | null
    description: string | null
    qty: string
    unitPrice: string
    uom: string | null
    discountPercent: string | null
    taxRatePercent: string | null
    poLine: { description: string; qty: string; unitPrice: string; receivedQty: string; productId: string | null } | null
  }[]
  payments: PaymentRow[]
  creditNotes: { id: string; invoiceNumber: string; amount: string; status: string; invoiceDate: string | null }[]
  creditedInvoice: { id: string; invoiceNumber: string } | null
}

export function useSupplierInvoice(id: string) {
  return useSuspenseQuery({
    queryKey: ["supplier-invoices", id],
    queryFn: () => apiFetch<SupplierInvoiceDetail>(`/api/v1/supplier-invoices/${id}`),
  })
}

/** Non-suspending list, for picking the invoice a credit note applies to. */
export function useSupplierInvoicesOptions() {
  return useQuery({
    queryKey: ["supplier-invoices", "options"],
    queryFn: () => apiFetch<{ invoices: SupplierInvoiceListItem[] }>("/api/v1/supplier-invoices"),
  })
}

export function useUpdateSupplierInvoice(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SupplierInvoiceInput) => apiFetch(`/api/v1/supplier-invoices/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-invoices"] })
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] })
    },
  })
}

export function useCancelSupplierInvoice(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/supplier-invoices/${id}/cancel`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["supplier-invoices"] }),
  })
}

export function useRecordSupplierPayment(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PaymentInput) => apiFetch(`/api/v1/supplier-invoices/${id}/payments`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["supplier-invoices"] }),
  })
}

export function useDeleteSupplierPayment(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (paymentId: string) => apiFetch(`/api/v1/supplier-invoices/${id}/payments/${paymentId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["supplier-invoices"] }),
  })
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
    mutationFn: (data: SupplierInvoiceInput) =>
      apiFetch<{ id: string }>("/api/v1/supplier-invoices", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-invoices"] })
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] })
    },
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
