"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Plus, Trash2, Upload, FileText } from "lucide-react"

import { usePermits, useCreatePermit, useDeletePermit, type TradePermit } from "@/hooks/use-permits"
import { useFileUpload } from "@/hooks/use-file-upload"
import { computeDocumentStatus } from "@/lib/document-status"
import { TRADE_PERMIT_TYPES } from "@/lib/validations/logistics"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

const TYPE_LABELS: Record<string, string> = {
  IMPORT_PERMIT: "Import Permit",
  EXPORT_PERMIT: "Export Permit",
  PHYTOSANITARY_CERTIFICATE: "Phytosanitary Certificate",
  INSPECTION_PERMIT: "Inspection Permit",
  OTHER: "Other",
}

const STATUS_CONFIG: Record<string, { label: string; tone: "success" | "warning" | "danger" | "faint" }> = {
  active: { label: "Active", tone: "success" },
  expiring_soon: { label: "Expiring soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
  no_expiry: { label: "No expiry set", tone: "faint" },
}

export function PermitsManagement() {
  const { data } = usePermits()
  const [type, setType] = useState<(typeof TRADE_PERMIT_TYPES)[number]>("IMPORT_PERMIT")
  const [permitNumber, setPermitNumber] = useState("")
  const [issuingAuthority, setIssuingAuthority] = useState("")
  const [issueDate, setIssueDate] = useState("")
  const [expiryDate, setExpiryDate] = useState("")
  const [pendingFile, setPendingFile] = useState<{ fileUrl: string; fileName: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const createMutation = useCreatePermit()
  const deleteMutation = useDeletePermit()
  const { upload, isUploading } = useFileUpload()

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "TradePermit", "new")
      setPendingFile({ fileUrl, fileName })
      toast.success("File attached — click Add to save the permit")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function handleAdd() {
    try {
      await createMutation.mutateAsync({
        type,
        permitNumber: permitNumber || undefined,
        issuingAuthority: issuingAuthority || undefined,
        issueDate: issueDate || undefined,
        expiryDate: expiryDate || undefined,
        fileUrl: pendingFile?.fileUrl,
        fileName: pendingFile?.fileName,
      })
      setPermitNumber("")
      setIssuingAuthority("")
      setIssueDate("")
      setExpiryDate("")
      setPendingFile(null)
      toast.success("Permit added")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add permit")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Permit removed")
    } catch {
      toast.error("Couldn't remove permit")
    }
  }

  const columns: SheetColumn<TradePermit>[] = [
    { key: "type", label: "Type", render: (p) => TYPE_LABELS[p.type] ?? p.type },
    { key: "permitNumber", label: "Permit no.", render: (p) => p.permitNumber ?? "—" },
    { key: "issuingAuthority", label: "Issuing authority", render: (p) => p.issuingAuthority ?? "—" },
    { key: "expiryDate", label: "Expiry date", render: (p) => (p.expiryDate ? new Date(p.expiryDate).toLocaleDateString() : "—") },
    {
      key: "status",
      label: "Status",
      render: (p) => {
        const status = computeDocumentStatus(p.expiryDate ? new Date(p.expiryDate) : null)
        const config = STATUS_CONFIG[status]
        return <StatusBadge label={config.label} tone={config.tone} />
      },
    },
    { key: "shipment", label: "Shipment", render: (p) => p.shipment?.referenceNumber ?? "—" },
    { key: "product", label: "Product", render: (p) => p.product?.name ?? "—" },
    {
      key: "file",
      label: "File",
      render: (p) =>
        p.fileUrl ? (
          <a href={p.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-brand hover:underline">
            <FileText className="size-4" /> {p.fileName ?? "View"}
          </a>
        ) : (
          <span className="text-ink-muted">Not uploaded</span>
        ),
    },
    {
      key: "actions",
      label: "",
      render: (p) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(p.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {data.permits.length === 0 ? (
        <p className="text-sm text-ink-faint">No permits or licenses recorded yet.</p>
      ) : (
        <SheetTable columns={columns} rows={data.permits} getRowKey={(p) => p.id} />
      )}
      <div className="space-y-2 rounded-xl border border-border p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Select value={type} onValueChange={(v) => v && setType(v as (typeof TRADE_PERMIT_TYPES)[number])}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRADE_PERMIT_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Permit number" value={permitNumber} onChange={(e) => setPermitNumber(e.target.value)} />
          <Input placeholder="Issuing authority" value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} />
          <Input type="date" placeholder="Issue date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Input type="date" placeholder="Expiry date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
          <Button type="button" variant="outline" disabled={isUploading} onClick={() => fileInputRef.current?.click()}>
            <Upload className="size-4" /> {isUploading ? "Uploading..." : pendingFile ? "Attached" : "Attach file"}
          </Button>
          <Button type="button" onClick={handleAdd} disabled={createMutation.isPending} className="sm:col-span-2">
            <Plus className="size-4" /> Add permit
          </Button>
        </div>
      </div>
    </div>
  )
}
