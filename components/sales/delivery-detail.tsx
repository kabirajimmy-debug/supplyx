"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, Download, Ship, Upload, XCircle } from "lucide-react"

import { useCancelDelivery, useCreateShipmentFromDelivery, useDelivery, useRecordPod } from "@/hooks/use-deliveries"
import type { CompanyProfile } from "@/hooks/use-organization"
import { useFileUpload } from "@/hooks/use-file-upload"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"
import { DELIVERY_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate } from "@/lib/commerce"
import { apiFetch } from "@/lib/api-client"
import { buildCommercialPdf } from "@/lib/commercial-documents"
import { deliveryNotePdfDoc } from "@/lib/document-builders"
import { downloadBlob } from "@/lib/trade-documents"
import { EmailDocumentButton } from "@/components/documents/email-document-button"

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })

export function DeliveryDetailView({ id }: { id: string }) {
  const router = useRouter()
  const { data: d } = useDelivery(id)
  const cancel = useCancelDelivery(id)
  const pod = useRecordPod(id)
  const ship = useCreateShipmentFromDelivery(id)
  const { upload, isUploading } = useFileUpload()
  const [downloading, setDownloading] = useState(false)
  const [receivedBy, setReceivedBy] = useState("")
  const [receivedAt, setReceivedAt] = useState("")
  const [podNotes, setPodNotes] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<"road" | "sea" | "air" | "rail">("road")
  const st = DELIVERY_STATUS_CONFIG[d.status] ?? { label: d.status, tone: "faint" as const }

  async function buildPdf() {
    const org = await apiFetch<CompanyProfile>("/api/v1/settings/company")
    return { blob: await buildCommercialPdf(deliveryNotePdfDoc(d, org)), fileName: `${d.deliveryNumber}.pdf` }
  }

  async function downloadPdf() {
    setDownloading(true)
    try {
      const { blob, fileName } = await buildPdf()
      downloadBlob(blob, fileName)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't build the PDF")
    } finally {
      setDownloading(false)
    }
  }

  async function savePod(e: React.FormEvent) {
    e.preventDefault()
    try {
      const uploaded = file ? await upload(file, "DeliveryNote", id) : null
      await pod.mutateAsync({ receivedBy, receivedAt: receivedAt ? new Date(receivedAt).toISOString() : undefined, notes: podNotes || undefined, fileUrl: uploaded?.fileUrl, fileName: uploaded?.fileName })
      toast.success("Proof of delivery recorded")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save")
    }
  }

  async function doCancel() {
    if (!window.confirm("Cancel this delivery? The goods go back into stock and the order reopens for delivery.")) return
    try {
      await cancel.mutateAsync()
      toast.success("Delivery cancelled; stock returned")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't cancel")
    }
  }

  async function createShipment() {
    try {
      const s = await ship.mutateAsync(mode)
      toast.success("Shipment created")
      router.push(`/dashboard/logistics/shipments/${s.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create the shipment")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">Delivery note {d.deliveryNumber}</h2>
            <StatusBadge label={st.label} tone={st.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            <Link href={`/dashboard/sales/customers/${d.customerId}`} className="hover:text-brand">
              {d.customer.name}
            </Link>{" "}
            · order{" "}
            <Link href={`/dashboard/sales/orders/${d.salesOrderId}`} className="hover:text-brand">
              {d.salesOrder.orderNumber}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={downloadPdf} disabled={downloading}>
            <Download className="size-4" /> {downloading ? "Preparing..." : "PDF"}
          </Button>
          {d.status !== "CANCELLED" && (
            <EmailDocumentButton
              entityType="DeliveryNote"
              entityId={d.id}
              defaultTo={[d.customer.email]}
              defaultSubject={`Delivery note ${d.deliveryNumber}${d.salesOrder.customerReference ? ` for your order ${d.salesOrder.customerReference}` : ""}`}
              defaultMessage={`Dear ${d.customer.contactName ?? d.customer.name},\n\nYour goods have been dispatched. The delivery note ${d.deliveryNumber} is attached${d.trackingNumber ? ` (tracking number ${d.trackingNumber})` : ""}.\n\nThank you.`}
              buildPdf={buildPdf}
            />
          )}
          {d.status === "DISPATCHED" && (
            <Button size="sm" variant="destructive" onClick={doCancel} disabled={cancel.isPending}>
              <XCircle className="size-4" /> Cancel delivery
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGrid
            items={[
              { label: "Dispatched", value: formatDate(d.dispatchedAt) },
              { label: "From warehouse", value: d.warehouse.name },
              { label: "Deliver to", value: d.deliveryAddress },
              { label: "Carrier", value: d.carrierName },
              { label: "Vehicle", value: d.vehicleNumber },
              { label: "Driver", value: [d.driverName, d.driverPhone].filter(Boolean).join(" · ") || null },
              { label: "Tracking no.", value: d.trackingNumber },
              { label: "Created by", value: d.createdBy.name },
              { label: "Notes", value: d.notes },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Goods</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0 pb-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2">Item</th>
                <th className="px-4 py-2 text-right">Qty</th>
                <th className="px-4 py-2">Batch / lot</th>
                <th className="px-4 py-2">Expiry</th>
              </tr>
            </thead>
            <tbody>
              {d.lines.map((l) => (
                <tr key={l.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-2 text-ink">
                    {l.description}
                    {l.product?.sku && <span className="block text-xs text-ink-faint">SKU {l.product.sku}</span>}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {fmt(Number(l.qty))} {l.uom ?? ""}
                  </td>
                  <td className="px-4 py-2 text-ink-muted">{l.lotNumber ?? "—"}</td>
                  <td className="px-4 py-2 text-ink-muted">{l.expiryDate ? formatDate(l.expiryDate) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {d.status !== "CANCELLED" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="size-4 text-ink-muted" /> Proof of delivery
            </CardTitle>
          </CardHeader>
          <CardContent>
            {d.status === "DELIVERED" ? (
              <DetailGrid
                items={[
                  { label: "Received by", value: d.podReceivedBy },
                  { label: "Received on", value: d.podReceivedAt ? new Date(d.podReceivedAt).toLocaleString("en-GB") : null },
                  { label: "Notes", value: d.podNotes },
                  {
                    label: "Signed copy",
                    value: d.podFileUrl ? (
                      <a href={d.podFileUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                        {d.podFileName ?? "Open"}
                      </a>
                    ) : null,
                  },
                ]}
              />
            ) : (
              <form onSubmit={savePod} className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rb">Received by (name)</Label>
                  <Input id="rb" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ra">Received on</Label>
                  <Input id="ra" type="datetime-local" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="pn">Notes (damages, shortages...)</Label>
                  <Input id="pn" value={podNotes} onChange={(e) => setPodNotes(e.target.value)} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="pf">Signed delivery note (photo or scan)</Label>
                  <Input id="pf" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" size="sm" disabled={pod.isPending || isUploading || !receivedBy.trim()}>
                    <Upload className="size-4" /> {isUploading ? "Uploading..." : "Record proof of delivery"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {d.status !== "CANCELLED" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Ship className="size-4 text-ink-muted" /> Shipment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.shipments.map((s) => (
              <Link key={s.id} href={`/dashboard/logistics/shipments/${s.id}`} className="flex justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                <span className="text-ink">{s.referenceNumber ?? "Shipment"}</span>
                <span className="text-xs capitalize text-ink-muted">
                  {s.mode} · {s.status.toLowerCase().replace(/_/g, " ")}
                </span>
              </Link>
            ))}
            {d.shipments.length === 0 && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mode">Transport mode</Label>
                  <select id="mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="h-9 rounded-md border border-border bg-background px-2 text-sm">
                    <option value="road">Road</option>
                    <option value="sea">Sea</option>
                    <option value="air">Air</option>
                    <option value="rail">Rail</option>
                  </select>
                </div>
                <Button size="sm" variant="outline" onClick={createShipment} disabled={ship.isPending}>
                  Create shipment to track this delivery
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
