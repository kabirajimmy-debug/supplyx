"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { FiscalDetailsInput, CustomerInput, SalesInvoiceInput, SalesOrderInput } from "@/lib/validations/sales"
import type { PaymentInput } from "@/lib/validations/commerce"
import type { PaymentRow } from "@/hooks/use-finance"

export interface Customer {
  id: string
  code: string | null
  name: string
  legalName: string | null
  country: string
  city: string | null
  address: string | null
  postalCode: string | null
  shippingAddress: string | null
  taxId: string | null
  email: string | null
  phone: string | null
  website: string | null
  contactName: string | null
  currency: string | null
  paymentTerms: string | null
  incoterm: string | null
  creditLimit: string | null
  status: string
  notes: string | null
  _count?: { salesOrders: number; salesInvoices: number }
}

export interface CustomerDetail extends Customer {
  outstandingBase: number
  baseCurrency: string
  salesOrders: { id: string; orderNumber: string; status: string; orderDate: string; currency: string }[]
  salesInvoices: {
    id: string
    invoiceNumber: string
    type: string
    status: string
    issueDate: string
    dueDate: string | null
    total: string
    amountPaid: string
    currency: string
  }[]
}

export interface SalesLine {
  id: string
  deliveredQty?: string
  returnedQty?: string
  productId: string | null
  description: string
  qty: string
  uom: string | null
  unitPrice: string
  discountPercent: string | null
  taxRatePercent: string | null
  hsCode: string | null
  countryOfOrigin: string | null
  product: { sku: string; name?: string } | null
}

export interface SalesOrderListItem {
  id: string
  orderNumber: string
  customerId: string
  status: string
  orderDate: string
  requestedDeliveryDate: string | null
  currency: string
  shippingCost: string | null
  customer: { name: string; country: string }
  lines: { qty: string; unitPrice: string; discountPercent: string | null; taxRatePercent: string | null }[]
}

export interface SalesOrderDetail extends Omit<SalesOrderListItem, "customer" | "lines"> {
  customerReference: string | null
  exchangeRate: string | null
  incoterm: string | null
  incotermLocation: string | null
  paymentTerms: string | null
  shipFromWarehouseId: string | null
  shippingAddress: string | null
  notes: string | null
  customer: Customer
  shipFromWarehouse: { id: string; name: string; address: string | null; city: string | null; country: string | null } | null
  lines: SalesLine[]
  invoices: { id: string; invoiceNumber: string; type: string; status: string; total: string; currency: string }[]
  deliveries: {
    id: string
    deliveryNumber: string
    status: string
    dispatchedAt: string
    podReceivedBy: string | null
    podReceivedAt: string | null
    warehouse: { name: string }
    _count: { lines: number }
  }[]
  shipments: { id: string; referenceNumber: string | null; status: string; mode: string; eta: string | null }[]
  reservations: { salesOrderLineId: string | null; qty: string }[]
}

export interface SalesInvoiceListItem {
  id: string
  invoiceNumber: string
  type: string
  customerId: string
  status: string
  issueDate: string
  dueDate: string | null
  currency: string
  total: string
  amountPaid: string
  customer: { name: string; country: string }
  salesOrder: { id: string; orderNumber: string } | null
}

export interface SalesInvoiceDetail extends Omit<SalesInvoiceListItem, "customer" | "salesOrder"> {
  salesOrderId: string | null
  creditedInvoiceId: string | null
  supplyDate: string | null
  exchangeRate: string | null
  paymentTerms: string | null
  incoterm: string | null
  incotermLocation: string | null
  customerReference: string | null
  subtotal: string
  discountAmount: string
  taxAmount: string
  shippingAmount: string
  sellerTaxId: string | null
  buyerTaxId: string | null
  notes: string | null
  servedBy: string | null
  createdAt: string
  convertedFrom: { id: string; invoiceNumber: string } | null
  convertedTo: { id: string; invoiceNumber: string } | null
  fiscalDocumentNumber: string | null
  fiscalVerificationCode: string | null
  fiscalDeviceNumber: string | null
  fiscalIssuedAt: string | null
  fiscalQrCode: string | null
  fiscalMode: string | null
  fiscalSource: string | null
  customer: Customer
  salesOrder: { id: string; orderNumber: string; shippingAddress: string | null } | null
  lines: SalesLine[]
  payments: PaymentRow[]
  creditNotes: { id: string; invoiceNumber: string; total: string; status: string }[]
  creditedInvoice: { id: string; invoiceNumber: string } | null
}

const invalidate = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["customers"] })
  qc.invalidateQueries({ queryKey: ["sales-orders"] })
  qc.invalidateQueries({ queryKey: ["sales-invoices"] })
}

export function useCustomers() {
  return useSuspenseQuery({ queryKey: ["customers"], queryFn: () => apiFetch<{ customers: Customer[] }>("/api/v1/customers") })
}
export function useCustomersOptions() {
  return useQuery({ queryKey: ["customers", "options"], queryFn: () => apiFetch<{ customers: Customer[] }>("/api/v1/customers") })
}
export function useCustomer(id: string) {
  return useSuspenseQuery({ queryKey: ["customers", id], queryFn: () => apiFetch<CustomerDetail>(`/api/v1/customers/${id}`) })
}
export function useSaveCustomer(id?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CustomerInput) =>
      apiFetch<{ id: string }>(id ? `/api/v1/customers/${id}` : "/api/v1/customers", { method: id ? "PATCH" : "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}

export function useSalesOrders() {
  return useSuspenseQuery({ queryKey: ["sales-orders"], queryFn: () => apiFetch<{ salesOrders: SalesOrderListItem[] }>("/api/v1/sales-orders") })
}
export function useSalesOrdersOptions() {
  return useQuery({ queryKey: ["sales-orders", "options"], queryFn: () => apiFetch<{ salesOrders: SalesOrderListItem[] }>("/api/v1/sales-orders") })
}
export function useSalesOrder(id: string) {
  return useSuspenseQuery({ queryKey: ["sales-orders", id], queryFn: () => apiFetch<SalesOrderDetail>(`/api/v1/sales-orders/${id}`) })
}
export function useSaveSalesOrder(id?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SalesOrderInput) =>
      apiFetch<{ id: string }>(id ? `/api/v1/sales-orders/${id}` : "/api/v1/sales-orders", { method: id ? "PATCH" : "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useSalesOrderAction(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { action: "confirm" | "ship" | "cancel"; overrideCreditLimit?: boolean }) =>
      apiFetch<{ shortages?: { description: string; needed: number; reserved: number }[] }>(`/api/v1/sales-orders/${id}/status`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useInvoiceSalesOrder(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (type: "INVOICE" | "PROFORMA") =>
      apiFetch<{ id: string }>(`/api/v1/sales-orders/${id}/invoice`, { method: "POST", body: JSON.stringify({ type }) }),
    onSuccess: () => invalidate(qc),
  })
}

export function useSalesInvoices() {
  return useSuspenseQuery({ queryKey: ["sales-invoices"], queryFn: () => apiFetch<{ salesInvoices: SalesInvoiceListItem[] }>("/api/v1/sales-invoices") })
}
export function useSalesInvoicesOptions() {
  return useQuery({ queryKey: ["sales-invoices", "options"], queryFn: () => apiFetch<{ salesInvoices: SalesInvoiceListItem[] }>("/api/v1/sales-invoices") })
}
export function useSalesInvoice(id: string) {
  return useSuspenseQuery({ queryKey: ["sales-invoices", id], queryFn: () => apiFetch<SalesInvoiceDetail>(`/api/v1/sales-invoices/${id}`) })
}
export function useSaveSalesInvoice(id?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SalesInvoiceInput) =>
      apiFetch<{ id: string }>(id ? `/api/v1/sales-invoices/${id}` : "/api/v1/sales-invoices", { method: id ? "PATCH" : "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useSalesInvoiceAction(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (action: "issue" | "void") => apiFetch<{ efrisError?: string | null }>(`/api/v1/sales-invoices/${id}/status`, { method: "POST", body: JSON.stringify({ action }) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useRecordCustomerPayment(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: PaymentInput) => apiFetch(`/api/v1/sales-invoices/${id}/payments`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}
export function useDeleteCustomerPayment(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (paymentId: string) => apiFetch(`/api/v1/sales-invoices/${id}/payments/${paymentId}`, { method: "DELETE" }),
    onSuccess: () => invalidate(qc),
  })
}

export function useRecordFiscalDetails(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: FiscalDetailsInput) => apiFetch(`/api/v1/sales-invoices/${id}/fiscal`, { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => invalidate(qc),
  })
}

export function useConvertProforma(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<{ id: string; invoiceNumber: string }>(`/api/v1/sales-invoices/${id}/convert`, { method: "POST" }),
    onSuccess: () => invalidate(qc),
  })
}

export function useGenerateInternalFiscal(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/sales-invoices/${id}/fiscal`, { method: "POST" }),
    onSuccess: () => invalidate(qc),
  })
}
