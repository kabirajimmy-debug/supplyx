"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface SuperAdminOverview {
  totalOrganizations: number
  statusCounts: { PENDING: number; ACTIVE: number; TRIAL: number; SUSPENDED: number; CANCELLED: number; EXPIRED: number }
  totalUsers: number
  activeUsers: number
  activeSubscriptions: number
  monthlyRecurringRevenue: number
  annualRecurringRevenue: number
  orgGrowth: { month: string; count: number }[]
  userGrowth: { month: string; count: number }[]
}

export function useSuperAdminOverview() {
  return useSuspenseQuery({
    queryKey: ["superadmin", "overview"],
    queryFn: () => apiFetch<SuperAdminOverview>("/api/v1/superadmin/overview"),
  })
}

export interface SuperAdminTradingProfile {
  id: string
  orgId: string
  displayName: string
  companyType: string
  verificationStatus: "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "SUSPENDED"
  verifiedAt: string | null
  isPublished: boolean
  createdAt: string
  org: { id: string; name: string; country: string | null }
}

export interface SuperAdminTradingCommunityOverview {
  summary: {
    registeredCompanies: number
    publishedCompanies: number
    verifiedCompanies: number
    openCommunityRfqs: number
    publishedListings: number
    activeTrades: number
    completedTrades: number
    totalTradeValue: number
  }
  profiles: SuperAdminTradingProfile[]
}

export function useSuperAdminTradingCommunity() {
  return useSuspenseQuery({
    queryKey: ["superadmin", "trading-community"],
    queryFn: () => apiFetch<SuperAdminTradingCommunityOverview>("/api/v1/superadmin/trading-community"),
  })
}

export function useUpdateTradingProfileVerification(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (verificationStatus: string) =>
      apiFetch(`/api/v1/superadmin/trading-community/${id}`, { method: "PATCH", body: JSON.stringify({ verificationStatus }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["superadmin", "trading-community"] }),
  })
}
