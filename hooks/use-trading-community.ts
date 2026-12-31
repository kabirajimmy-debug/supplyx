"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { TradingProfileInput, MarketplaceListingInput } from "@/lib/validations/trading-community"

export interface TradingProfile {
  id: string
  orgId: string
  displayName: string
  tagline: string | null
  companyType: string
  countriesServed: string[]
  tradeCapabilities: string[]
  certifications: string[]
  yearsInBusiness: number | null
  verificationStatus: "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "SUSPENDED"
  verifiedAt: string | null
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

export interface DirectoryProfile extends TradingProfile {
  org: { id: string; name: string; country: string | null }
}

/** Own org's TradingProfile — null if it hasn't created one yet. Not suspending: the profile page must render a "create yours" state on null. */
export function useOwnTradingProfile() {
  return useQuery({
    queryKey: ["trading-community", "profile"],
    queryFn: () => apiFetch<TradingProfile | null>("/api/v1/trading-community/profile"),
  })
}

export function useUpdateTradingProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TradingProfileInput) =>
      apiFetch<TradingProfile>("/api/v1/trading-community/profile", { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "profile"] }),
  })
}

export interface DirectoryFilters {
  q?: string
  country?: string
  companyType?: string
  verifiedOnly?: boolean
}

// Plain (non-suspending) query, like useProductSupplierSearch — filters
// change on every keystroke/select, and re-suspending the whole page on each
// change would flicker the table instead of just updating it in place.
export function useCompanyDirectory(filters: DirectoryFilters = {}) {
  const search = new URLSearchParams()
  if (filters.q) search.set("q", filters.q)
  if (filters.country) search.set("country", filters.country)
  if (filters.companyType) search.set("companyType", filters.companyType)
  if (filters.verifiedOnly) search.set("verifiedOnly", "true")

  return useQuery({
    queryKey: ["trading-community", "directory", filters],
    queryFn: () => apiFetch<{ profiles: DirectoryProfile[] }>(`/api/v1/trading-community/directory?${search.toString()}`),
  })
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useDirectoryCompany(orgId: string) {
  return useSuspenseQuery({
    queryKey: ["trading-community", "directory", orgId],
    queryFn: () => apiFetch<DirectoryProfile>(`/api/v1/trading-community/directory/${orgId}`),
  })
}

export interface MarketplaceListing {
  id: string
  orgId: string
  productId: string
  visibility: "PRIVATE" | "COMMUNITY" | "SELECTED_PARTNERS"
  priceMin: string | null
  priceMax: string | null
  currency: string | null
  availableQty: string | null
  imageUrls: string[]
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  product: { id: string; name: string; sku: string; uom: string }
}

export interface CommunityListing extends MarketplaceListing {
  product: { id: string; name: string; sku: string; uom: string; description: string | null; hsCode: string | null; countryOfOrigin: string | null }
  org: { id: string; name: string; country: string | null }
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useOwnListings() {
  return useSuspenseQuery({
    queryKey: ["trading-community", "listings"],
    queryFn: () => apiFetch<{ listings: MarketplaceListing[] }>("/api/v1/trading-community/listings"),
  })
}

export function useCreateListing() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: MarketplaceListingInput) =>
      apiFetch<MarketplaceListing>("/api/v1/trading-community/listings", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "listings"] }),
  })
}

export function useUpdateListing(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<MarketplaceListingInput>) =>
      apiFetch<MarketplaceListing>(`/api/v1/trading-community/listings/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "listings"] }),
  })
}

export function useDeleteListing() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/trading-community/listings/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "listings"] }),
  })
}

// Plain (non-suspending) query — same reasoning as useCompanyDirectory.
export function useMarketplaceBrowse(q?: string) {
  const search = new URLSearchParams()
  if (q) search.set("q", q)

  return useQuery({
    queryKey: ["trading-community", "marketplace", q ?? ""],
    queryFn: () => apiFetch<{ listings: CommunityListing[] }>(`/api/v1/trading-community/marketplace?${search.toString()}`),
  })
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useMarketplaceListing(id: string) {
  return useSuspenseQuery({
    queryKey: ["trading-community", "marketplace", id],
    queryFn: () => apiFetch<CommunityListing>(`/api/v1/trading-community/marketplace/${id}`),
  })
}

export interface CommunityRfq {
  id: string
  title: string
  status: string
  dueDate: string | null
  deliveryLocation: string | null
  createdAt: string
  org: { id: string; name: string; country: string | null }
  lines: { id: string; description: string; qty: string; uom: string }[]
}

// Plain (non-suspending) query — same reasoning as useCompanyDirectory.
export function useCommunityRfqs(q?: string) {
  const search = new URLSearchParams()
  if (q) search.set("q", q)

  return useQuery({
    queryKey: ["trading-community", "rfqs", q ?? ""],
    queryFn: () => apiFetch<{ rfqs: CommunityRfq[] }>(`/api/v1/trading-community/rfqs?${search.toString()}`),
  })
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useCommunityRfq(id: string) {
  return useSuspenseQuery({
    queryKey: ["trading-community", "rfqs", id],
    queryFn: () => apiFetch<CommunityRfq>(`/api/v1/trading-community/rfqs/${id}`),
  })
}

export interface CommunityQuoteLineInput {
  rfqLineId: string
  unitPrice: number
  leadTimeDays?: number
  moq?: number
}

export function useSubmitCommunityQuote(rfqId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { currency: string; validUntil?: string; lines: CommunityQuoteLineInput[] }) =>
      apiFetch(`/api/v1/trading-community/rfqs/${rfqId}/quote`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "quotations"] }),
  })
}

export interface RespondedQuotation {
  id: string
  currency: string
  validUntil: string | null
  status: string
  createdAt: string
  rfq: { id: string; title: string; dueDate: string | null; status: string }
  org: { id: string; name: string; country: string | null }
  lines: { id: string; unitPrice: string; leadTimeDays: number | null; moq: number | null }[]
  purchaseOrders: { id: string; poNumber: string; status: string }[]
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useMyRespondedQuotations() {
  return useSuspenseQuery({
    queryKey: ["trading-community", "quotations"],
    queryFn: () => apiFetch<{ quotations: RespondedQuotation[] }>("/api/v1/trading-community/quotations"),
  })
}

export interface TradingCommunitySummary {
  hasPublishedProfile: boolean
  verificationStatus: "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "SUSPENDED" | null
  activeTradingPartners: number
  myOpenCommunityRfqs: number
  activeTrades: number
  totalTrades: number
  verifiedCompaniesInCommunity: number
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useTradingCommunitySummary() {
  return useSuspenseQuery({
    queryKey: ["trading-community", "summary"],
    queryFn: () => apiFetch<TradingCommunitySummary>("/api/v1/trading-community/summary"),
  })
}
