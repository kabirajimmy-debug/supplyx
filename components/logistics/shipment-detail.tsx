"use client"

import { Suspense } from "react"
import { toast } from "sonner"
import { FastForward } from "lucide-react"

import { useShipment, useAdvanceShipment } from "@/hooks/use-shipments"
import { useCarrierOptions, useAssignCarrier } from "@/hooks/use-carriers"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SHIPMENT_STATUS_CONFIG } from "@/lib/status-config"
import { RouteProgress } from "@/components/logistics/route-progress"
import { ShipmentChecklist } from "@/components/logistics/shipment-checklist"
import { CustomsDocumentUpload } from "@/components/logistics/customs-document-upload"
import { TradeDocuments } from "@/components/logistics/trade-documents"
import { FreightCostForm } from "@/components/logistics/freight-cost-form"
import { LandedCostView } from "@/components/logistics/landed-cost-view"
import {
  ShipmentInfoSection,
  ShipmentCustomsSection,
  ShipmentCargoSection,
  ShipmentLegsSection,
  ShipmentPortEventsSection,
  ShipmentAuditTrailSection,
} from "@/components/logistics/shipment-detail-sections"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"

export function ShipmentDetail({ id }: { id: string }) {
  const { data: shipment } = useShipment(id)
  const { data: carriersData } = useCarrierOptions()
  const advanceMutation = useAdvanceShipment(id)
  const assignCarrierMutation = useAssignCarrier(id)
  const config = SHIPMENT_STATUS_CONFIG[shipment.status] ?? { label: shipment.status, tone: "faint" as const }

  async function handleAdvance() {
    try {
      await advanceMutation.mutateAsync()
      toast.success("Shipment advanced to next milestone")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't advance shipment")
    }
  }

  async function handleAssignCarrier(carrierId: string) {
    try {
      await assignCarrierMutation.mutateAsync(carrierId || null)
      toast.success(carrierId ? "Carrier assigned" : "Carrier unassigned")
    } catch {
      toast.error("Couldn't update the carrier")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{shipment.referenceNumber ?? (shipment.po ? shipment.po.poNumber : "Shipment")}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {shipment.mode.toUpperCase()} · {shipment.po?.supplier.name ?? "No linked PO"}
            {shipment.po && shipment.referenceNumber && ` · ${shipment.po.poNumber}`}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">Carrier</span>
            <Select value={shipment.carrier?.id ?? "__none"} onValueChange={(v) => v && handleAssignCarrier(v === "__none" ? "" : v)}>
              <SelectTrigger className="h-8 w-48 text-xs">
                <SelectValue placeholder="Not assigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Not assigned</SelectItem>
                {carriersData?.carriers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {shipment.status !== "DELIVERED" && (
          <Button size="sm" onClick={handleAdvance} disabled={advanceMutation.isPending}>
            <FastForward className="size-4" /> {advanceMutation.isPending ? "Advancing..." : "Advance milestone (mock carrier)"}
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Shipment information</CardTitle>
        </CardHeader>
        <CardContent>
          <ShipmentInfoSection shipment={shipment} shipmentId={id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Route & transport legs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RouteProgress mode={shipment.mode} originPort={shipment.originPort} destPort={shipment.destPort} status={shipment.status} />
          <ShipmentLegsSection shipmentId={id} legs={shipment.legs} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cargo / items</CardTitle>
        </CardHeader>
        <CardContent>
          <ShipmentCargoSection shipmentId={id} cargoLines={shipment.cargoLines} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customs & trade compliance</CardTitle>
        </CardHeader>
        <CardContent>
          <ShipmentCustomsSection shipment={shipment} shipmentId={id} />
        </CardContent>
      </Card>

      <TradeDocuments shipmentId={id} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Port & border operations</CardTitle>
        </CardHeader>
        <CardContent>
          <ShipmentPortEventsSection shipmentId={id} events={shipment.portOperationEvents} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit trail</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-24 w-full" />}>
            <ShipmentAuditTrailSection shipmentId={id} />
          </Suspense>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Milestone checklist</CardTitle>
          </CardHeader>
          <CardContent>
            <ShipmentChecklist status={shipment.status} milestones={shipment.milestones} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Containers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {shipment.containers.length === 0 ? (
              <p className="text-ink-faint">No containers recorded.</p>
            ) : (
              shipment.containers.map((c) => (
                <div key={c.id} className="flex flex-col gap-0.5 border-b border-border pb-2 last:border-0">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">{c.containerNo}</span>
                    <span className="text-ink-muted">{c.sealNo ?? "—"}</span>
                  </div>
                  <span className="text-xs text-ink-faint">
                    {[c.containerType, c.containerSize, c.grossWeightKg && `${c.grossWeightKg} kg`, c.status, c.currentLocation]
                      .filter(Boolean)
                      .join(" · ") || "No further detail recorded"}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customs documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <CustomsDocumentUpload shipmentId={id} />
            {shipment.documents.length === 0 ? (
              <p className="text-sm text-ink-faint">No documents uploaded yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {shipment.documents.map((d) => (
                  <li key={d.id}>
                    <a href={d.fileUrl} target="_blank" rel="noreferrer" className="text-ink hover:text-brand">
                      {d.fileName}
                    </a>
                    <span className="ml-2 text-xs text-ink-muted capitalize">{d.type.replaceAll("_", " ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Landed cost</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FreightCostForm shipmentId={id} />
            <ErrorBoundary>
              <Suspense fallback={<Skeleton className="h-40 w-full" />}>
                <LandedCostView shipmentId={id} />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Checkpoints (real device GPS)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {shipment.checkpoints.length === 0 ? (
              <p className="text-ink-faint">No checkpoints logged by the carrier yet.</p>
            ) : (
              shipment.checkpoints.map((c) => (
                <div key={c.id} className="flex items-center justify-between">
                  <span className="text-ink">
                    {c.lat.toFixed(4)}, {c.lng.toFixed(4)} {c.note && `— ${c.note}`}
                  </span>
                  <span className="text-xs text-ink-faint">{new Date(c.recordedAt).toLocaleString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {shipment.proofOfDelivery && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Proof of delivery</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shipment.proofOfDelivery.signatureDataUrl} alt="Signature" className="h-24 rounded border border-border bg-white" />
              {shipment.proofOfDelivery.signedByName && <p className="text-ink-muted">Received by: {shipment.proofOfDelivery.signedByName}</p>}
              {shipment.proofOfDelivery.quantityDelivered && <p className="text-ink-muted">Quantity: {shipment.proofOfDelivery.quantityDelivered}</p>}
              {shipment.proofOfDelivery.damageNotes && <p className="text-danger">Damage: {shipment.proofOfDelivery.damageNotes}</p>}
              {shipment.proofOfDelivery.photoUrl && (
                <a href={shipment.proofOfDelivery.photoUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                  View delivery photo
                </a>
              )}
              <p className="text-xs text-ink-faint">Recorded {new Date(shipment.proofOfDelivery.recordedAt).toLocaleString()}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
