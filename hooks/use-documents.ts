"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface DocumentRow {
  id: string
  source: "general" | "supplier" | "carrier" | "customs" | "transport_job" | "permit" | "customs_declaration"
  category: string
  fileName: string
  fileUrl: string
  linkedLabel: string | null
  linkedHref: string | null
  createdAt: string
  uploadedBy: string | null
  deletable: boolean
}

export function useDocuments() {
  return useSuspenseQuery({
    queryKey: ["documents"],
    queryFn: () => apiFetch<{ documents: DocumentRow[] }>("/api/v1/documents"),
  })
}

export interface CreateDocumentInput {
  category: string
  fileUrl: string
  fileName: string
  mimeType?: string
  sizeBytes?: number
}

export function useUploadDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateDocumentInput) => apiFetch("/api/v1/documents", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents"] }),
  })
}

export function useDeleteDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/documents/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents"] }),
  })
}
