"use client"

import { useState } from "react"
import { toast } from "sonner"
import { FileText } from "lucide-react"

import { useShipment, useAddCustomsDocument } from "@/hooks/use-shipments"
import { useFileUpload } from "@/hooks/use-file-upload"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  buildCommercialInvoicePdf,
  buildCustomsDeclarationPdf,
  downloadBlob,
  findMissingCustomsData,
  type TradeDocumentExtras,
} from "@/lib/trade-documents"

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Generates a Commercial Invoice / Customs Declaration PDF from this
 * shipment's real linked data (PO, supplier, org, landed costs). The fields
 * below cover only what genuinely isn't modeled anywhere yet (payment terms
 * wording, contract number, declarant/broker names) — everything else comes
 * straight from the database, never fabricated.
 */
export function TradeDocuments({ shipmentId }: { shipmentId: string }) {
  const { data: shipment } = useShipment(shipmentId)
  const { upload, isUploading } = useFileUpload()
  const addDocument = useAddCustomsDocument(shipmentId)

  const [paymentTerms, setPaymentTerms] = useState("")
  const [contractNumber, setContractNumber] = useState("")
  const [declarantName, setDeclarantName] = useState("")
  const [brokerName, setBrokerName] = useState(shipment.carrier?.name ?? "")
  const [brokerPhone, setBrokerPhone] = useState(shipment.carrier?.contactPhone ?? "")
  const [generating, setGenerating] = useState<"invoice" | "declaration" | null>(null)

  async function generate(kind: "invoice" | "declaration") {
    if (kind === "declaration") {
      const missing = findMissingCustomsData(shipment)
      if (missing.length > 0) {
        toast.error("Can't generate a customs declaration yet", {
          description: `${missing.slice(0, 3).join(" ")}${missing.length > 3 ? ` (+${missing.length - 3} more)` : ""} Add this in the shipment's Cargo/items section first.`,
        })
        return
      }
    }
    setGenerating(kind)
    try {
      const base = shipment.referenceNumber ?? shipment.id.slice(-6)
      const extras: TradeDocumentExtras = {
        documentNumber: kind === "invoice" ? `${base}-CI` : `${base}-CD`,
        documentDate: todayIso(),
        paymentTerms: paymentTerms || undefined,
        contractNumber: contractNumber || undefined,
        declarantName: declarantName || undefined,
        brokerName: brokerName || undefined,
        brokerPhone: brokerPhone || undefined,
      }
      const blob =
        kind === "invoice" ? await buildCommercialInvoicePdf(shipment, extras) : await buildCustomsDeclarationPdf(shipment, extras)
      const filename = `${extras.documentNumber}.pdf`
      downloadBlob(blob, filename)

      try {
        const file = new File([blob], filename, { type: "application/pdf" })
        const { fileUrl, fileName } = await upload(file, "Shipment", shipmentId)
        await addDocument.mutateAsync({ type: kind === "invoice" ? "commercial_invoice" : "customs_declaration", fileUrl, fileName })
        toast.success(`${kind === "invoice" ? "Commercial invoice" : "Customs declaration"} downloaded and attached to this shipment`)
      } catch (err) {
        toast.message("Downloaded — not attached to shipment documents", {
          description: err instanceof Error ? err.message : "File storage isn't configured.",
        })
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't generate the document")
    } finally {
      setGenerating(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Trade documents</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-ink-faint">
          Generated from this shipment&apos;s linked purchase order, supplier, and organization records. Anything
          below is used only on the document itself, not saved elsewhere.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Terms of payment</Label>
            <Input placeholder="e.g. 30 days net, LC at sight" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Contract number</Label>
            <Input value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Declarant / signatory name</Label>
            <Input value={declarantName} onChange={(e) => setDeclarantName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Broker name</Label>
            <Input value={brokerName} onChange={(e) => setBrokerName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Broker phone</Label>
            <Input value={brokerPhone} onChange={(e) => setBrokerPhone(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={generating !== null || isUploading} onClick={() => generate("invoice")}>
            <FileText className="size-4" /> {generating === "invoice" ? "Generating..." : "Commercial invoice"}
          </Button>
          <Button size="sm" variant="outline" disabled={generating !== null || isUploading} onClick={() => generate("declaration")}>
            <FileText className="size-4" /> {generating === "declaration" ? "Generating..." : "Customs declaration"}
          </Button>
        </div>
        {!shipment.po && (
          <p className="text-xs text-warning">This shipment has no linked purchase order — goods lines will be empty until one is linked.</p>
        )}
      </CardContent>
    </Card>
  )
}
