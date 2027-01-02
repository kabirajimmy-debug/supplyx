"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { ProductInput } from "@/lib/validations/product"

export interface ProductListParams {
  page?: number
  pageSize?: number
  status?: string
  q?: string
}

function productsQueryKey(params: ProductListParams = {}) {
  return ["products", params] as const
}

export interface ProductListItem {
  id: string
  sku: string
  name: string
  status: string
  uom: string
  description: string | null
  hsCode: string | null
  countryOfOrigin: string | null
  weightKg: string | null
  cost: string | null
  avgCost?: string | null
  inspectOnReceipt?: boolean
  efrisCommodityCode?: string | null
  sellingPrice: string | null
  batchTracked: boolean
  serialTracked: boolean
  createdAt: string
  category: { id: string; name: string } | null
  supplier: { id: string; name: string } | null
}

export interface ProductDetail extends ProductListItem {
  barcode: string | null
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useProducts(params: ProductListParams = {}) {
  const search = new URLSearchParams()
  if (params.page) search.set("page", String(params.page))
  if (params.pageSize) search.set("pageSize", String(params.pageSize))
  if (params.status) search.set("status", params.status)
  if (params.q) search.set("q", params.q)

  return useSuspenseQuery({
    queryKey: productsQueryKey(params),
    queryFn: () => apiFetch<{ products: ProductListItem[]; total: number }>(`/api/v1/products?${search.toString()}`),
  })
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useProduct(id: string) {
  return useSuspenseQuery({
    queryKey: ["products", id],
    queryFn: () => apiFetch<ProductDetail>(`/api/v1/products/${id}`),
  })
}

/** Non-suspending — for populating a <select> without blocking the whole page. */
export function useProductsOptions() {
  return useQuery({
    queryKey: ["products", "options"],
    queryFn: () => apiFetch<{ products: ProductListItem[] }>("/api/v1/products?pageSize=200"),
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProductInput) =>
      apiFetch("/api/v1/products", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] })
    },
  })
}

export function useUpdateProduct(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProductInput) =>
      apiFetch(`/api/v1/products/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] })
    },
  })
}
