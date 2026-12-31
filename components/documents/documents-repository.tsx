"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { FileText, FolderOpen, Search, Trash2, Upload } from "lucide-react"

import { useDocuments, useUploadDocument, useDeleteDocument, type DocumentRow } from "@/hooks/use-documents"
import { useFileUpload } from "@/hooks/use-file-upload"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

const SOURCE_LABELS: Record<DocumentRow["source"], string> = {
  general: "General",
  supplier: "Supplier",
  carrier: "Carrier",
  customs: "Shipment / Customs",
  transport_job: "Transport Job",
  permit: "Trade Permit",
  customs_declaration: "Customs Declaration",
}

const SOURCE_TONE: Record<DocumentRow["source"], "faint" | "info" | "brand" | "warning" | "success"> = {
  general: "faint",
  supplier: "info",
  carrier: "brand",
  customs: "warning",
  transport_job: "success",
  permit: "info",
  customs_declaration: "warning",
}

const CATEGORY_OPTIONS = ["General", "Policy", "Certification", "Contract", "Other"]

function UploadDocumentForm({ onDone }: { onDone: () => void }) {
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0])
  const [pendingFile, setPendingFile] = useState<{ fileUrl: string; fileName: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { upload, isUploading } = useFileUpload()
  const uploadMutation = useUploadDocument()

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "Document", "general")
      setPendingFile({ fileUrl, fileName })
      toast.success("File attached — click Save to add it to the repository")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function handleSave() {
    if (!pendingFile) {
      toast.error("Attach a file first")
      return
    }
    try {
      await uploadMutation.mutateAsync({ category, fileUrl: pendingFile.fileUrl, fileName: pendingFile.fileName })
      toast.success("Document added")
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save document")
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Category</label>
        <Select value={category} onValueChange={(v) => v && setCategory(v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
      <Button type="button" variant="outline" disabled={isUploading} onClick={() => fileInputRef.current?.click()} className="w-full">
        <Upload className="size-4" /> {isUploading ? "Uploading..." : pendingFile ? `Attached: ${pendingFile.fileName}` : "Choose file"}
      </Button>
      <Button type="button" onClick={handleSave} disabled={uploadMutation.isPending || !pendingFile} className="w-full">
        Save document
      </Button>
    </div>
  )
}

export function DocumentsRepository() {
  const { data } = useDocuments()
  const deleteMutation = useDeleteDocument()
  const [search, setSearch] = useState("")
  const [sourceFilter, setSourceFilter] = useState<DocumentRow["source"] | "all">("all")
  const [showUpload, setShowUpload] = useState(false)

  const filtered = useMemo(() => {
    return data.documents.filter((d) => {
      if (sourceFilter !== "all" && d.source !== sourceFilter) return false
      if (search && !d.fileName.toLowerCase().includes(search.toLowerCase()) && !d.category.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [data.documents, search, sourceFilter])

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Document removed")
    } catch {
      toast.error("Couldn't remove document")
    }
  }

  const counts = useMemo(() => {
    const bySource: Record<string, number> = {}
    for (const d of data.documents) bySource[d.source] = (bySource[d.source] ?? 0) + 1
    return bySource
  }, [data.documents])

  const columns: SheetColumn<DocumentRow>[] = [
    {
      key: "fileName",
      label: "File",
      render: (d) => (
        <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-brand hover:underline">
          <FileText className="size-4 shrink-0" /> {d.fileName}
        </a>
      ),
    },
    { key: "category", label: "Category", render: (d) => <span className="capitalize">{d.category}</span> },
    { key: "source", label: "Module", render: (d) => <StatusBadge label={SOURCE_LABELS[d.source]} tone={SOURCE_TONE[d.source]} /> },
    {
      key: "linked",
      label: "Linked to",
      render: (d) =>
        d.linkedLabel && d.linkedHref ? (
          <Link href={d.linkedHref} className="text-ink hover:text-brand hover:underline">
            {d.linkedLabel}
          </Link>
        ) : (
          <span className="text-ink-faint">—</span>
        ),
    },
    { key: "uploadedBy", label: "Uploaded by", render: (d) => d.uploadedBy ?? "—" },
    { key: "createdAt", label: "Date", render: (d) => new Date(d.createdAt).toLocaleDateString() },
    {
      key: "actions",
      label: "",
      render: (d) =>
        d.deletable ? (
          <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(d.id)} disabled={deleteMutation.isPending}>
            <Trash2 className="size-4 text-danger" />
          </Button>
        ) : null,
    },
  ]

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">
        A single view across every document already attached elsewhere in the app (suppliers, carriers, shipment customs docs, transport
        jobs, trade permits) plus general documents you upload here directly. Specialized documents are managed from their own module —
        only general uploads can be deleted from this page.
      </p>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Total documents</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{data.documents.length}</p>
        </div>
        {(Object.keys(SOURCE_LABELS) as DocumentRow["source"][]).map((s) => (
          <div key={s} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{SOURCE_LABELS[s]}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{counts[s] ?? 0}</p>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-base">All documents</CardTitle>
          <Button size="sm" onClick={() => setShowUpload(true)}>
            <Upload className="size-4" /> Upload document
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
              <Input placeholder="Search by file name or category" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={sourceFilter} onValueChange={(v) => v && setSourceFilter(v as DocumentRow["source"] | "all")}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All modules</SelectItem>
                {(Object.keys(SOURCE_LABELS) as DocumentRow["source"][]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {SOURCE_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No documents found"
              description={data.documents.length === 0 ? "Nothing has been uploaded yet." : "Try a different search or filter."}
            />
          ) : (
            <SheetTable columns={columns} rows={filtered} getRowKey={(d) => `${d.source}-${d.id}`} />
          )}
        </CardContent>
      </Card>

      <Sheet open={showUpload} onOpenChange={setShowUpload}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Upload document</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            <UploadDocumentForm onDone={() => setShowUpload(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
