"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { NetworkEdge, NetworkNode, NetworkRisk, TradeLane } from "@/lib/supply-network"
import type { ProductSourceInput, SupplierLinkInput, SupplierSiteInput } from "@/lib/validations/network"

export interface SupplyNetwork {
  nodes: NetworkNode[]
  edges: NetworkEdge[]
  lanes: TradeLane[]
  risks: NetworkRisk[]
  coverage: { key: string; label: string; value: number | null; fix: string }[]
  tierCounts: { tier: number; count: number }[]
  spendByCountry: { country: string; amount: number; percent: number }[]
  baseCurrency: string
}

export interface SupplierSite {
  id: string
  name: string
  type: string
  country: string
  city: string | null
  address: string | null
  capacity: string | null
  employees: number | null
  certifications: string | null
  isPrimary: boolean
  latitude: number | null
  locationPrecision: string | null
  _count: { productSources: number }
}

export interface SupplierLinkRow {
  id: string
  material: string | null
  criticality: string
  sharePercent: string | null
  subSupplier?: { id: string; name: string; country: string }
  supplier?: { id: string; name: string; country: string }
}

export interface ProductSourceRow {
  id: string
  isPreferred: boolean
  sharePercent: string | null
  unitPrice: string | null
  currency: string | null
  leadTimeDays: number | null
  moq: string | null
  supplierSku: string | null
  countryOfOrigin: string | null
  supplier: { id: string; name: string; country: string; riskScore: number }
  site: { id: string; name: string; city: string | null; country: string } | null
}

export function useSupplyNetwork() {
  return useQuery({ queryKey: ["supply-network"], queryFn: () => apiFetch<SupplyNetwork>("/api/v1/supply-network") })
}

export function useSupplierSites(supplierId: string) {
  return useQuery({
    queryKey: ["suppliers", supplierId, "sites"],
    queryFn: () => apiFetch<{ sites: SupplierSite[] }>(`/api/v1/suppliers/${supplierId}/sites`),
    enabled: !!supplierId,
  })
}

export function useSupplierLinks(supplierId: string) {
  return useQuery({
    queryKey: ["suppliers", supplierId, "links"],
    queryFn: () => apiFetch<{ subSuppliers: SupplierLinkRow[]; suppliesTo: SupplierLinkRow[] }>(`/api/v1/suppliers/${supplierId}/links`),
  })
}

export function useProductSources(productId: string) {
  return useQuery({
    queryKey: ["products", productId, "sources"],
    queryFn: () => apiFetch<{ sources: ProductSourceRow[] }>(`/api/v1/products/${productId}/sources`),
  })
}

function useNetworkMutation<T>(fn: (v: T) => Promise<unknown>, keys: unknown[][]) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of keys) qc.invalidateQueries({ queryKey: k })
      qc.invalidateQueries({ queryKey: ["supply-network"] })
    },
  })
}

export function useAddSupplierSite(supplierId: string) {
  return useNetworkMutation(
    (data: SupplierSiteInput) => apiFetch(`/api/v1/suppliers/${supplierId}/sites`, { method: "POST", body: JSON.stringify(data) }),
    [["suppliers", supplierId, "sites"]]
  )
}
export function useDeleteSupplierSite(supplierId: string) {
  return useNetworkMutation(
    (siteId: string) => apiFetch(`/api/v1/suppliers/${supplierId}/sites/${siteId}`, { method: "DELETE" }),
    [["suppliers", supplierId, "sites"]]
  )
}
export function useAddSupplierLink(supplierId: string) {
  return useNetworkMutation(
    (data: SupplierLinkInput) => apiFetch(`/api/v1/suppliers/${supplierId}/links`, { method: "POST", body: JSON.stringify(data) }),
    [["suppliers"]]
  )
}
export function useDeleteSupplierLink(supplierId: string) {
  return useNetworkMutation(
    (linkId: string) => apiFetch(`/api/v1/suppliers/${supplierId}/links/${linkId}`, { method: "DELETE" }),
    [["suppliers"]]
  )
}
export function useAddProductSource(productId: string) {
  return useNetworkMutation(
    (data: ProductSourceInput) => apiFetch(`/api/v1/products/${productId}/sources`, { method: "POST", body: JSON.stringify(data) }),
    [["products", productId, "sources"]]
  )
}
export function useDeleteProductSource(productId: string) {
  return useNetworkMutation(
    (sourceId: string) => apiFetch(`/api/v1/products/${productId}/sources/${sourceId}`, { method: "DELETE" }),
    [["products", productId, "sources"]]
  )
}
