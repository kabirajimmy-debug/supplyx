"use client"

import { useQuery, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { RequisitionInput } from "@/lib/validations/procurement"

export interface AiConversationSummary {
  id: string
  title: string | null
  createdAt: string
  updatedAt: string
}

/** The caller's own SupplyX AI conversations, most recently active first. Not suspending — the panel shouldn't block on this. */
export function useAiConversations(enabled: boolean = true) {
  return useQuery({
    queryKey: ["ai-conversations"],
    queryFn: () => apiFetch<{ conversations: AiConversationSummary[] }>("/api/v1/ai/conversations"),
    enabled,
  })
}

export interface AiConversationDetail extends AiConversationSummary {
  messages: { id: string; role: string; content: unknown; createdAt: string }[]
}

export function useAiConversation(id: string | null) {
  return useQuery({
    queryKey: ["ai-conversations", id],
    queryFn: () => apiFetch<AiConversationDetail>(`/api/v1/ai/conversations/${id}`),
    enabled: !!id,
  })
}

export interface AdvisorItem {
  dimension: string
  level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  subject: string
  detail: string
  entityType: string
  entityId: string
}

export function useAiAdvisor() {
  return useSuspenseQuery({
    queryKey: ["ai-advisor"],
    queryFn: () => apiFetch<{ items: AdvisorItem[]; aiConfigured: boolean }>("/api/v1/ai/advisor"),
  })
}

/** The AI brief over the advisor items — loaded separately so the items never wait for it. */
export function useAiAdvisorSummary(enabled: boolean) {
  return useQuery({
    queryKey: ["ai-advisor", "summary"],
    queryFn: () => apiFetch<{ summary: string | null; aiConfigured: boolean }>("/api/v1/ai/advisor/summary"),
    enabled,
    retry: false,
    staleTime: 30 * 60_000,
  })
}

export interface ReplenishmentSuggestion {
  productId: string
  sku: string
  name: string
  uom: string
  onHand: number
  reorderPoint: number
  suggestedQty: number
  supplierId: string | null
  supplierName: string | null
  estimatedUnitCost: number | null
  alreadyInFlight: boolean
}

export function useReplenishmentSuggestions() {
  return useSuspenseQuery({
    queryKey: ["ai-replenishment"],
    queryFn: () =>
      apiFetch<{ suggestions: ReplenishmentSuggestion[]; rationale: Record<string, string> | null; aiConfigured: boolean }>(
        "/api/v1/ai/replenishment"
      ),
  })
}

export function useCreateRequisitionFromSuggestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: RequisitionInput) => apiFetch("/api/v1/requisitions", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-replenishment"] })
      queryClient.invalidateQueries({ queryKey: ["requisitions"] })
    },
  })
}

export interface QuoteRecommendation {
  recommendation: string | null
  aiConfigured: boolean
}

export function useRfqRecommendation(rfqId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["ai-rfq-recommendation", rfqId],
    queryFn: () => apiFetch<QuoteRecommendation>(`/api/v1/rfqs/${rfqId}/recommendation`),
    enabled,
  })
}

export interface ExtractedQuoteLine {
  description: string
  qty: number
  unitPrice: number
}

export interface ExtractedQuote {
  supplierNameGuess: string | null
  currency: string
  lines: ExtractedQuoteLine[]
}

export function useExtractQuote() {
  return useMutation({
    mutationFn: (text: string) => apiFetch<{ extracted: ExtractedQuote }>("/api/v1/ai/extract-quote", { method: "POST", body: JSON.stringify({ text }) }),
  })
}

export interface MaintenanceGuidance {
  possibleCauses: string[]
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  recommendedActions: string[]
  safetyPrecautions: string[]
  recommendedSpareParts: string[]
  shouldMarkCritical: boolean
}

export function useMaintenanceGuidance() {
  return useMutation({
    mutationFn: (data: { equipmentId: string; description: string }) =>
      apiFetch<{ guidance: MaintenanceGuidance }>("/api/v1/ai/maintenance-guidance", { method: "POST", body: JSON.stringify(data) }),
  })
}
