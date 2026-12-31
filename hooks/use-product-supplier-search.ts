"use client"

import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface ProductSupplierMatch {
  id: string
  name: string
  country: string
  lat: number
  lng: number
  status: string
  qualityScore: number
  deliveryScore: number
  riskScore: number
  isLocal: boolean
  matchType: "confirmed" | "category"
  matchedProducts: string[]
  href: string
}

export interface ProductSupplierSearchResult {
  query: string
  matchedProductCount: number
  suppliers: ProductSupplierMatch[]
  localCount: number
  internationalCount: number
}

export function useProductSupplierSearch(query: string) {
  return useQuery({
    queryKey: ["control-tower", "product-search", query],
    queryFn: () => apiFetch<ProductSupplierSearchResult>(`/api/v1/control-tower/product-search?q=${encodeURIComponent(query)}`),
    enabled: query.trim().length >= 2,
  })
}
