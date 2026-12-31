"use client"

import { toast } from "sonner"
import { FastForward, MapPin } from "lucide-react"

import {
  useCarrierPortalShipment,
  useCarrierPortalAdvance,
  useLogCheckpoint,
  useRecordShipmentPod,
  type ProofOfDeliveryPayload,
} from "@/hooks/use-carrier-portal"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { SHIPMENT_STATUS_CONFIG } from "@/lib/status-config"
import { getCurrentPosition } from "@/lib/use-geolocation"
import { ProofOfDeliveryForm } from "@/components/carrier-portal/proof-of-delivery-form"

export function CarrierShipmentDetail({ id }: { id: string }) {
  const { data: shipment } = useCarrierPortalShipment(id)
  const advanceMutation = useCarrierPortalAdvance(id)
  const checkpointMutation = useLogCheckpoint(id)
  const podMutation = useRecordShipmentPod(id)
  const config = SHIPMENT_STATUS_CONFIG[shipment.status] ?? { label: shipment.status, tone: "faint" as const }

  async function handleAdvance() {
    try {
      await advanceMutation.mutateAsync()
      toast.success("Status updated")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update status")
    }
  }

  async function handleLogCheckpoint() {
    try {
      const pos = await getCurrentPosition()
      await checkpointMutation.mutateAsync(pos)
      toast.success("Checkpoint logged")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't log checkpoint")
    }
  }

  async function handleRecordPod(data: ProofOfDeliveryPayload) {
    try {
      await podMutation.mutateAsync(data)
      toast.success("Proof of delivery recorded — shipment marked delivered")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record proof of delivery")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{shipment.po?.poNumber ?? `Shipment #${shipment.id.slice(-6)}`}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {shipment.mode.toUpperCase()} · {shipment.originPort} &rarr; {shipment.destPort}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={handleLogCheckpoint} disabled={checkpointMutation.isPending}>
            <MapPin className="size-4" /> Log checkpoint
          </Button>
          {shipment.status !== "DELIVERED" && (
            <Button size="sm" onClick={handleAdvance} disabled={advanceMutation.isPending}>
              <FastForward className="size-4" /> {advanceMutation.isPending ? "Updating..." : "Advance to next status"}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Milestone timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {shipment.milestones.map((m) => {
              const mConfig = SHIPMENT_STATUS_CONFIG[m.status] ?? { label: m.status, tone: "faint" as const }
              return (
                <div key={m.id} className="flex items-start justify-between text-sm">
                  <div>
                    <StatusBadge label={mConfig.label} tone={mConfig.tone} />
                    {m.location && <p className="mt-1 text-ink-muted">{m.location}</p>}
                  </div>
                  <span className="text-xs text-ink-faint">{new Date(m.createdAt).toLocaleString()}</span>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Checkpoints (real device GPS)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {shipment.checkpoints.length === 0 ? (
              <p className="text-ink-faint">No checkpoints logged yet.</p>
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

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Containers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {shipment.containers.length === 0 ? (
              <p className="text-ink-faint">No containers recorded.</p>
            ) : (
              shipment.containers.map((c) => (
                <div key={c.containerNo} className="flex justify-between">
                  <span className="text-ink">{c.containerNo}</span>
                  <span className="text-ink-muted">{c.sealNo ?? "—"}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Documents</CardTitle>
          </CardHeader>
          <CardContent>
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
      </div>

      {shipment.proofOfDelivery ? (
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
      ) : (
        <ProofOfDeliveryForm entityType="Shipment" entityId={id} onSubmit={handleRecordPod} isPending={podMutation.isPending} />
      )}
    </div>
  )
}
