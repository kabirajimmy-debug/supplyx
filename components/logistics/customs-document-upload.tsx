"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useFileUpload } from "@/hooks/use-file-upload"
import { useAddCustomsDocument } from "@/hooks/use-shipments"

const DOC_TYPES = [
  { value: "certificate_of_origin", label: "Certificate of Origin" },
  { value: "commercial_invoice", label: "Commercial Invoice" },
  { value: "customs_declaration", label: "Customs Declaration" },
  { value: "packing_list", label: "Packing List" },
  { value: "bill_of_lading", label: "Bill of Lading" },
  { value: "airway_bill", label: "Airway Bill" },
  { value: "insurance_certificate", label: "Insurance Certificate" },
  { value: "delivery_note", label: "Delivery Note" },
  { value: "proof_of_delivery", label: "Proof of Delivery" },
  { value: "import_permit", label: "Import Permit" },
  { value: "export_permit", label: "Export Permit" },
  { value: "inspection_certificate", label: "Inspection Certificate" },
  { value: "duty_receipt", label: "Customs Duty Receipt" },
]

export function CustomsDocumentUpload({ shipmentId }: { shipmentId: string }) {
  const [docType, setDocType] = useState("certificate_of_origin")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { upload, isUploading } = useFileUpload()
  const addDocument = useAddCustomsDocument(shipmentId)

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "Shipment", shipmentId)
      await addDocument.mutateAsync({ type: docType as never, fileUrl, fileName })
      toast.success("Document uploaded")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={docType} onValueChange={(v) => v && setDocType(v)}>
        <SelectTrigger className="w-56">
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
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isUploading || addDocument.isPending}
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="size-4" /> {isUploading ? "Uploading..." : "Upload document"}
      </Button>
    </div>
  )
}
