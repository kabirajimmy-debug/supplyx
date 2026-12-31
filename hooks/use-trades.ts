"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface TradeListItem {
  id: string
  tradeSeq: number
  buyerOrgId: string
  sellerOrgId: string
  status: string
  value: string | null
  currency: string | null
  createdAt: string
  updatedAt: string
  buyerOrg: { id: string; name: string; country: string | null }
  sellerOrg: { id: string; name: string; country: string | null }
}

export interface TradeDetail extends TradeListItem {
  myRole: "buyer" | "seller"
  rfqId: string | null
  rfq: { id: string; title: string } | null
  quotationId: string | null
  quotation: { id: string } | null
  purchaseOrderId: string | null
  purchaseOrder: { id: string; poNumber: string } | null
  shipmentId: string | null
  shipment: { id: string; referenceNumber: string | null; status: string } | null
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useTrades() {
  return useSuspenseQuery({
    queryKey: ["trading-community", "trades"],
    queryFn: () => apiFetch<{ trades: TradeListItem[] }>("/api/v1/trading-community/trades"),
  })
}

/** Suspends until loaded — pair with a <Suspense> + <ErrorBoundary> wrapper. */
export function useTrade(id: string) {
  return useSuspenseQuery({
    queryKey: ["trading-community", "trades", id],
    queryFn: () => apiFetch<TradeDetail>(`/api/v1/trading-community/trades/${id}`),
  })
}

export interface TradeMessage {
  id: string
  tradeId: string
  senderOrgId: string
  senderUserId: string
  body: string
  createdAt: string
  senderOrg: { id: string; name: string }
  senderUser: { id: string; name: string }
}

export function useTradeMessages(id: string) {
  return useQuery({
    queryKey: ["trading-community", "trades", id, "messages"],
    queryFn: () => apiFetch<{ messages: TradeMessage[] }>(`/api/v1/trading-community/trades/${id}/messages`),
    refetchInterval: 15000,
  })
}

export function usePostTradeMessage(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) =>
      apiFetch<TradeMessage>(`/api/v1/trading-community/trades/${id}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "trades", id, "messages"] }),
  })
}

export interface TradeEvent {
  id: string
  tradeId: string
  actorOrgId: string
  type: string
  payload: unknown
  createdAt: string
  actorOrg: { id: string; name: string }
}

export function useTradeEvents(id: string) {
  return useQuery({
    queryKey: ["trading-community", "trades", id, "events"],
    queryFn: () => apiFetch<{ events: TradeEvent[] }>(`/api/v1/trading-community/trades/${id}/events`),
  })
}

export interface TradeDocument {
  id: string
  fileUrl: string
  fileName: string
  mimeType: string | null
  sizeBytes: number | null
  createdAt: string
  org: { id: string; name: string }
  uploadedBy: { id: string; name: string }
}

export function useTradeDocuments(id: string) {
  return useQuery({
    queryKey: ["trading-community", "trades", id, "documents"],
    queryFn: () => apiFetch<{ documents: TradeDocument[] }>(`/api/v1/trading-community/trades/${id}/documents`),
  })
}

export function useAddTradeDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { fileUrl: string; fileName: string; mimeType?: string; sizeBytes?: number }) =>
      apiFetch<TradeDocument>(`/api/v1/trading-community/trades/${id}/documents`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trading-community", "trades", id, "documents"] }),
  })
}
