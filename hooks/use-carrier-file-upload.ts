"use client"

import { useState } from "react"
import { apiFetch } from "@/lib/api-client"

interface PresignResponse {
  uploadUrl: string
  publicUrl: string
  fileName: string
}

/** Same as useFileUpload, but through the carrier-portal presign endpoint (requireCarrierSession, not requireApiSession). Requires R2 env vars to be configured server-side. */
export function useCarrierFileUpload() {
  const [isUploading, setIsUploading] = useState(false)

  async function upload(file: File, entityType: string, entityId: string): Promise<{ fileUrl: string; fileName: string }> {
    setIsUploading(true)
    try {
      const { uploadUrl, publicUrl } = await apiFetch<PresignResponse>("/api/v1/carrier-portal/uploads/presign", {
        method: "POST",
        body: JSON.stringify({
          entityType,
          entityId,
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
          fileSize: file.size,
        }),
      })

      const res = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } })
      if (!res.ok) throw new Error("Upload to storage failed")

      return { fileUrl: publicUrl, fileName: file.name }
    } finally {
      setIsUploading(false)
    }
  }

  return { upload, isUploading }
}
