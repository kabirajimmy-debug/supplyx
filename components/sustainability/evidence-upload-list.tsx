"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Upload, FileText, X } from "lucide-react"

import { Button } from "@/components/ui/button"

interface Props {
  evidenceUrls: string[]
  onChange: (urls: string[]) => void
  /** Upload-mechanism-agnostic so this one component serves both the authenticated org-profile form (useFileUpload) and the public no-login questionnaire (usePublicSustainabilityUpload). */
  upload: (file: File) => Promise<{ fileUrl: string; fileName: string }>
}

export function EvidenceUploadList({ evidenceUrls, onChange, upload }: Props) {
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploading(true)
    try {
      const { fileUrl } = await upload(file)
      onChange([...evidenceUrls, fileUrl])
      toast.success("Evidence attached")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
      <Button type="button" variant="outline" disabled={isUploading} onClick={() => fileInputRef.current?.click()}>
        <Upload className="size-4" /> {isUploading ? "Uploading..." : "Attach evidence (certificate, audit report...)"}
      </Button>
      {evidenceUrls.length > 0 && (
        <div className="space-y-1">
          {evidenceUrls.map((url, i) => (
            <div key={url} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
              <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-brand hover:underline">
                <FileText className="size-4" /> Evidence {i + 1}
              </a>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => onChange(evidenceUrls.filter((u) => u !== url))}>
                <X className="size-4 text-danger" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
