"use client"

import { useMutation, useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { SustainabilityDataInput } from "@/lib/validations/sustainability"
import type { SustainabilityData } from "@/hooks/use-sustainability"

export interface PublicSustainabilityRequest extends SustainabilityData {
  id: string
  status: "SENT" | "SUBMITTED"
  supplier: { name: string }
  org: { name: string }
}

export function usePublicSustainabilityRequest(token: string) {
  return useQuery({
    queryKey: ["public-sustainability-request", token],
    queryFn: () => apiFetch<PublicSustainabilityRequest>(`/api/v1/public/sustainability-requests/${token}`),
  })
}

export function useSubmitPublicSustainabilityResponse(token: string) {
  return useMutation({
    mutationFn: (data: SustainabilityDataInput) =>
      apiFetch(`/api/v1/public/sustainability-requests/${token}`, { method: "POST", body: JSON.stringify(data) }),
  })
}

export interface PublicPresignResponse {
  uploadUrl: string
  publicUrl: string
  fileName: string
}

/** No session — the request token itself is the auth for this presign call too. See app/api/v1/public/sustainability-requests/[token]/uploads/presign/route.ts. */
export function usePublicSustainabilityUpload(token: string) {
  return useMutation({
    mutationFn: async (file: File) => {
      const { uploadUrl, publicUrl } = await apiFetch<PublicPresignResponse>(`/api/v1/public/sustainability-requests/${token}/uploads/presign`, {
        method: "POST",
        body: JSON.stringify({ fileName: file.name, contentType: file.type || "application/octet-stream", fileSize: file.size }),
      })

      const res = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } })
      if (!res.ok) throw new Error("Upload to storage failed")

      return { fileUrl: publicUrl, fileName: file.name }
    },
  })
}
