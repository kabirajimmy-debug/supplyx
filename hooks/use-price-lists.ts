"use client"

import { useCallback } from "react"
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { PriceListInput } from "@/lib/validations/price-list"

export interface PriceListSummary {
  id: string
  name: string
  currency: string
  active: boolean
  validFrom: string | null
  validTo: string | null
  _count: { items: number; customers: number }
}
export interface PriceListDetail {
  id: string
  name: string
  currency: string
  active: boolean
  validFrom: string | null
  validTo: string | null
  notes: string | null
  items: { id: string; productId: string; minQty: string; unitPrice: string; discountPercent: string | null; product: { sku: string; name: string; uom: string; sellingPrice: string | null } }[]
  customers: { id: string; name: string }[]
}

export function usePriceLists() {
  return useSuspenseQuery({ queryKey: ["price-lists"], queryFn: () => apiFetch<{ priceLists: PriceListSummary[] }>("/api/v1/price-lists") })
}
export function usePriceList(id: string) {
  return useSuspenseQuery({ queryKey: ["price-lists", id], queryFn: () => apiFetch<PriceListDetail>(`/api/v1/price-lists/${id}`) })
}
export function useSavePriceList(id?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: PriceListInput) => apiFetch<{ id: string }>(id ? `/api/v1/price-lists/${id}` : "/api/v1/price-lists", { method: id ? "PUT" : "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["price-lists"] })
      qc.invalidateQueries({ queryKey: ["pricing"] })
    },
  })
}
export function useDeletePriceList(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/price-lists/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["price-lists"] }),
  })
}

type Tier = { productId: string; minQty: number; unitPrice: number; discountPercent: number | null }

/**
 * The customer's price-list price for a product at a quantity: the highest
 * quantity break not above the quantity. Only when the document's currency
 * matches the list's; otherwise null (the product's own price is used).
 */
export function useCustomerPricing(customerId: string | undefined) {
  const { data } = useQuery({
    queryKey: ["pricing", customerId],
    queryFn: () => apiFetch<{ priceList: { id: string; name: string; currency: string; items: Tier[] } | null }>(`/api/v1/pricing?customerId=${customerId}`),
    enabled: !!customerId,
  })
  const list = data?.priceList ?? null
  const priceFor = useCallback(
    (productId: string, qty: number, currency: string | undefined) => {
      if (!list || (currency && currency !== list.currency)) return null
      const tiers = list.items.filter((i) => i.productId === productId && i.minQty <= Math.max(qty, 0.0001)).sort((a, b) => b.minQty - a.minQty)
      const t = tiers[0] ?? list.items.filter((i) => i.productId === productId).sort((a, b) => a.minQty - b.minQty)[0]
      return t ? { unitPrice: t.unitPrice, discountPercent: t.discountPercent } : null
    },
    [list]
  )
  return { priceList: list, priceFor }
}
