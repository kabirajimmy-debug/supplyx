"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Upload, FileText, Trash2 } from "lucide-react"

import {
  useAddDeclarationDocument,
  useDeleteDeclarationDocument,
  type CustomsDeclarationDocumentDetail,
} from "@/hooks/use-customs-declarations"
import { useFileUpload } from "@/hooks/use-file-upload"
import { CUSTOMS_DECLARATION_DOCUMENT_TYPES } from "@/lib/validations/customs"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

function typeLabel(type: string) {
  return type
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

export function CustomsDeclarationDocuments({
  declarationId,
  documents,
}: {
  declarationId: string
  documents: CustomsDeclarationDocumentDetail[]
}) {
  const [docType, setDocType] = useState<(typeof CUSTOMS_DECLARATION_DOCUMENT_TYPES)[number]>(CUSTOMS_DECLARATION_DOCUMENT_TYPES[0])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { upload, isUploading } = useFileUpload()
  const addMutation = useAddDeclarationDocument(declarationId)
  const deleteMutation = useDeleteDeclarationDocument(declarationId)

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "CustomsDeclaration", declarationId)
      await addMutation.mutateAsync({ type: docType, fileUrl, fileName })
      toast.success("Document attached")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't attach document")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Document removed")
    } catch {
      toast.error("Couldn't remove document")
    }
  }

  const columns: SheetColumn<CustomsDeclarationDocumentDetail>[] = [
    { key: "type", label: "Type", render: (d) => typeLabel(d.type) },
    {
      key: "file",
      label: "File",
      render: (d) => (
        <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-brand hover:underline">
          <FileText className="size-4" /> {d.fileName}
        </a>
      ),
    },
    { key: "documentNumber", label: "Doc #", render: (d) => d.documentNumber ?? "—" },
    { key: "issuingAuthority", label: "Issuing authority", render: (d) => d.issuingAuthority ?? "—" },
    { key: "expiryDate", label: "Expiry", render: (d) => (d.expiryDate ? new Date(d.expiryDate).toLocaleDateString() : "—") },
    {
      key: "actions",
      label: "",
      render: (d) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(d.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {documents.length === 0 ? (
        <p className="text-sm text-ink-faint">No documents attached yet.</p>
      ) : (
        <SheetTable columns={columns} rows={documents} getRowKey={(d) => d.id} />
      )}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
        <Select value={docType} onValueChange={(v) => v && setDocType(v as (typeof CUSTOMS_DECLARATION_DOCUMENT_TYPES)[number])}>
          <SelectTrigger className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CUSTOMS_DECLARATION_DOCUMENT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {typeLabel(t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
        <Button type="button" variant="outline" disabled={isUploading || addMutation.isPending} onClick={() => fileInputRef.current?.click()}>
          <Upload className="size-4" /> {isUploading || addMutation.isPending ? "Uploading..." : "Attach file"}
        </Button>
      </div>
    </div>
  )
}
