"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Pencil } from "lucide-react"
import QRCode from "qrcode"

import { useCustomsDeclaration } from "@/hooks/use-customs-declarations"
import { CUSTOMS_DECLARATION_STATUS_CONFIG, CUSTOMS_DECLARATION_TYPE_CONFIG } from "@/lib/status-config"
import { downloadBlob } from "@/lib/trade-documents"
import { buildCustomsEntryPdfBlob } from "@/lib/customs-entry-document"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { CustomsDeclarationActions } from "@/components/logistics/customs/customs-declaration-actions"
import { CustomsDeclarationValidationPanel } from "@/components/logistics/customs/customs-declaration-validation-panel"
import { CustomsDeclarationTaxTable } from "@/components/logistics/customs/customs-declaration-tax-table"
import { CustomsDeclarationDocuments } from "@/components/logistics/customs/customs-declaration-documents"
import { CustomsDeclarationVersions } from "@/components/logistics/customs/customs-declaration-versions"
import { CustomsDeclarationQr } from "@/components/logistics/customs/customs-declaration-qr"
import {
  DeclarationPartiesSection,
  DeclarationRouteSection,
  DeclarationTransportSection,
  DeclarationGoodsSection,
  DeclarationFinancialSection,
  DeclarationAccountingSection,
} from "@/components/logistics/customs/customs-declaration-detail-sections"

const EDITABLE_STATUSES = ["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"]

export function CustomsDeclarationDetail({ id }: { id: string }) {
  const { data: declaration } = useCustomsDeclaration(id)
  const [canSubmit, setCanSubmit] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const typeConfig = CUSTOMS_DECLARATION_TYPE_CONFIG[declaration.declarationType] ?? { label: declaration.declarationType, tone: "faint" as const }
  const statusConfig = CUSTOMS_DECLARATION_STATUS_CONFIG[declaration.status] ?? { label: declaration.status, tone: "faint" as const }

  async function handleDownloadPdf() {
    setDownloading(true)
    try {
      const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin}/verify/customs/${declaration.verifyToken}`
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 200 })
      const blob = await buildCustomsEntryPdfBlob({
        declaration,
        issuingOrgName: declaration.org.name,
        qrDataUrl,
        generatedAt: new Date().toISOString(),
      })
      downloadBlob(blob, `${declaration.declarationNumber}-v${declaration.version}.pdf`)
    } catch {
      toast.error("Couldn't generate the PDF")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-xl">{declaration.declarationNumber}</CardTitle>
              {declaration.version > 1 && <span className="text-sm text-ink-muted">v{declaration.version}</span>}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <StatusBadge label={typeConfig.label} tone={typeConfig.tone} />
              <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
              {declaration.onHold && <StatusBadge label="On Hold" tone="danger" />}
              {!declaration.isCurrentVersion && <StatusBadge label="Superseded" tone="faint" />}
            </div>
          </div>
          <div className="flex items-start gap-2">
            {EDITABLE_STATUSES.includes(declaration.status) && (
              <Link href={`/dashboard/logistics/customs/declarations/${id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Pencil className="size-4" /> Edit
              </Link>
            )}
            <CustomsDeclarationActions
              declaration={declaration}
              canSubmit={canSubmit}
              onDownloadPdf={downloading ? undefined : handleDownloadPdf}
            />
          </div>
        </CardHeader>
        {declaration.shipmentId && (
          <CardContent>
            <p className="text-sm text-ink-muted">
              Linked to shipment{" "}
              <a href={`/dashboard/logistics/shipments/${declaration.shipmentId}`} className="text-brand hover:underline">
                {declaration.shipment?.referenceNumber ?? declaration.shipmentId}
              </a>
            </p>
          </CardContent>
        )}
      </Card>

      <CustomsDeclarationValidationPanel declarationId={declaration.id} onResult={(result) => setCanSubmit(result.canSubmit)} />

      <div className="grid gap-4 lg:grid-cols-3">
        <DeclarationPartiesSection declaration={declaration} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DeclarationRouteSection declaration={declaration} />
        <DeclarationTransportSection declaration={declaration} />
      </div>

      <DeclarationGoodsSection declaration={declaration} />

      <div className="grid gap-4 lg:grid-cols-2">
        <DeclarationFinancialSection declaration={declaration} />
        <DeclarationAccountingSection declaration={declaration} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tax calculation</CardTitle>
        </CardHeader>
        <CardContent>
          <CustomsDeclarationTaxTable declaration={declaration} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Supporting documents</CardTitle>
        </CardHeader>
        <CardContent>
          <CustomsDeclarationDocuments declarationId={declaration.id} documents={declaration.documents} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Versions</CardTitle>
          </CardHeader>
          <CardContent>
            <CustomsDeclarationVersions id={declaration.id} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verification</CardTitle>
          </CardHeader>
          <CardContent>
            <CustomsDeclarationQr verifyToken={declaration.verifyToken} declarationNumber={declaration.declarationNumber} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
