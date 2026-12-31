"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Plus, Trash2, Upload, FileText } from "lucide-react"

import {
  useAddCarrierDocument,
  useDeleteCarrierDocument,
  useAddCarrierRate,
  useDeleteCarrierRate,
  type CarrierDocument,
  type CarrierRate,
} from "@/hooks/use-carriers"
import { useFileUpload } from "@/hooks/use-file-upload"
import { computeDocumentStatus } from "@/lib/document-status"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

const DOC_TYPES = [
  { value: "registration_certificate", label: "Company Registration Certificate" },
  { value: "transport_license", label: "Transport License" },
  { value: "insurance_certificate", label: "Insurance Certificate" },
  { value: "tax_certificate", label: "Tax Certificate" },
  { value: "operating_permit", label: "Operating Permit" },
  { value: "driver_license", label: "Driver License" },
  { value: "vehicle_insurance", label: "Vehicle Insurance" },
  { value: "other", label: "Other" },
]

const DOC_STATUS_CONFIG: Record<string, { label: string; tone: "success" | "warning" | "danger" | "faint" }> = {
  active: { label: "Active", tone: "success" },
  expiring_soon: { label: "Expiring soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
  no_expiry: { label: "No expiry set", tone: "faint" },
}

export function CarrierDocumentsSection({ carrierId, documents }: { carrierId: string; documents: CarrierDocument[] }) {
  const [type, setType] = useState(DOC_TYPES[0].value)
  const [documentNumber, setDocumentNumber] = useState("")
  const [issueDate, setIssueDate] = useState("")
  const [expiryDate, setExpiryDate] = useState("")
  const [pendingFile, setPendingFile] = useState<{ fileUrl: string; fileName: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const addMutation = useAddCarrierDocument(carrierId)
  const deleteMutation = useDeleteCarrierDocument(carrierId)
  const { upload, isUploading } = useFileUpload()

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "Carrier", carrierId)
      setPendingFile({ fileUrl, fileName })
      toast.success("File attached — click Add to save the document")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function handleAdd() {
    try {
      await addMutation.mutateAsync({
        type: type as never,
        documentNumber,
        issueDate,
        expiryDate,
        fileUrl: pendingFile?.fileUrl,
        fileName: pendingFile?.fileName,
      })
      setDocumentNumber("")
      setIssueDate("")
      setExpiryDate("")
      setPendingFile(null)
      toast.success("Document added")
    } catch {
      toast.error("Couldn't add document")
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

  const columns: SheetColumn<CarrierDocument>[] = [
    { key: "type", label: "Document", render: (d) => DOC_TYPES.find((t) => t.value === d.type)?.label ?? d.type },
    { key: "documentNumber", label: "Document no.", render: (d) => d.documentNumber ?? "—" },
    { key: "issueDate", label: "Issue date", render: (d) => (d.issueDate ? new Date(d.issueDate).toLocaleDateString() : "—") },
    { key: "expiryDate", label: "Expiry date", render: (d) => (d.expiryDate ? new Date(d.expiryDate).toLocaleDateString() : "—") },
    {
      key: "status",
      label: "Status",
      render: (d) => {
        const status = computeDocumentStatus(d.expiryDate ? new Date(d.expiryDate) : null)
        const config = DOC_STATUS_CONFIG[status]
        return <StatusBadge label={config.label} tone={config.tone} />
      },
    },
    {
      key: "file",
      label: "File",
      render: (d) =>
        d.fileUrl ? (
          <a
            href={d.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-brand hover:underline"
          >
            <FileText className="size-4" /> {d.fileName ?? "View"}
          </a>
        ) : (
          <span className="text-ink-muted">Not uploaded</span>
        ),
    },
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
      {documents.length > 0 && <SheetTable columns={columns} rows={documents} getRowKey={(d) => d.id} />}
      <div className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-5">
        <Select value={type} onValueChange={(v) => v && setType(v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DOC_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input placeholder="Document no." value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} />
        <Input type="date" placeholder="Issue date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
        <Input type="date" placeholder="Expiry date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
        <div className="flex gap-2">
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            title={pendingFile ? pendingFile.fileName : "Attach a scanned copy of this document"}
          >
            <Upload className="size-4" />
            {isUploading ? "Uploading..." : pendingFile ? "Attached" : "Attach file"}
          </Button>
          <Button type="button" onClick={handleAdd} disabled={addMutation.isPending}>
            <Plus className="size-4" /> Add
          </Button>
        </div>
      </div>
    </div>
  )
}

export function CarrierRatesSection({ carrierId, rates }: { carrierId: string; rates: CarrierRate[] }) {
  const [originLocation, setOriginLocation] = useState("")
  const [destLocation, setDestLocation] = useState("")
  const [vehicleType, setVehicleType] = useState("")
  const [rate, setRate] = useState("")
  const [currency, setCurrency] = useState("USD")
  const addMutation = useAddCarrierRate(carrierId)
  const deleteMutation = useDeleteCarrierRate(carrierId)

  async function handleAdd() {
    if (!originLocation || !destLocation || !rate) {
      toast.error("Origin, destination, and rate are required")
      return
    }
    try {
      await addMutation.mutateAsync({ originLocation, destLocation, vehicleType, rate: Number(rate), currency })
      setOriginLocation("")
      setDestLocation("")
      setVehicleType("")
      setRate("")
      toast.success("Rate added")
    } catch {
      toast.error("Couldn't add rate")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Rate removed")
    } catch {
      toast.error("Couldn't remove rate")
    }
  }

  const columns: SheetColumn<CarrierRate>[] = [
    { key: "originLocation", label: "Origin" },
    { key: "destLocation", label: "Destination" },
    { key: "vehicleType", label: "Vehicle type", render: (r) => r.vehicleType ?? "—" },
    { key: "rate", label: "Rate", align: "right", render: (r) => `${r.currency} ${Number(r.rate).toLocaleString()}` },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(r.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {rates.length > 0 && <SheetTable columns={columns} rows={rates} getRowKey={(r) => r.id} />}
      <div className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-5">
        <Input placeholder="Origin (Kampala)" value={originLocation} onChange={(e) => setOriginLocation(e.target.value)} />
        <Input placeholder="Destination (Nairobi)" value={destLocation} onChange={(e) => setDestLocation(e.target.value)} />
        <Input placeholder="Vehicle type" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} />
        <Input type="number" step="0.01" placeholder="Rate" value={rate} onChange={(e) => setRate(e.target.value)} />
        <div className="flex gap-2">
          <Input placeholder="USD" value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-20" />
          <Button type="button" onClick={handleAdd} disabled={addMutation.isPending} className="flex-1">
            <Plus className="size-4" /> Add
          </Button>
        </div>
      </div>
    </div>
  )
}
