"use client"

import { useState, Suspense } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, Download, Pencil, Send } from "lucide-react"

import {
  usePurchaseOrder,
  useSubmitPurchaseOrder,
  useDecidePurchaseOrder,
  useSendPurchaseOrder,
  useAcknowledgePurchaseOrder,
} from "@/hooks/use-purchase-orders"
import type { CompanyProfile } from "@/hooks/use-organization"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import { PO_STATUS_CONFIG } from "@/lib/status-config"
import { ReceiveGoodsForm } from "@/components/procurement/receive-goods-form"
import { LandedCostsCard } from "@/components/procurement/landed-costs-card"
import { ThreeWayMatch } from "@/components/procurement/three-way-match"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorBoundary } from "@/components/error-boundary"
import { TotalsSummary } from "@/components/forms/line-items-editor"
import { DetailGrid } from "@/components/forms/detail-grid"
import { apiFetch } from "@/lib/api-client"
import { documentTotals, formatDate, formatMoney, lineAmounts, paymentTermsLabel } from "@/lib/commerce"
import { buildCommercialPdf } from "@/lib/commercial-documents"
import { incotermText, purchaseOrderPdfDoc } from "@/lib/document-builders"
import { downloadBlob } from "@/lib/trade-documents"
import { EmailDocumentButton } from "@/components/documents/email-document-button"

export function PoDetail({ id }: { id: string }) {
  const { data: po } = usePurchaseOrder(id)
  const [showReceiveForm, setShowReceiveForm] = useState(false)
  const [showAckForm, setShowAckForm] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const submitMutation = useSubmitPurchaseOrder(id)
  const decideMutation = useDecidePurchaseOrder(id)
  const sendMutation = useSendPurchaseOrder(id)
  const queryClient = useQueryClient()
  const config = PO_STATUS_CONFIG[po.status] ?? { label: po.status, tone: "faint" as const }
  const totals = documentTotals(po.lines, { shipping: po.shippingCost })

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action()
      toast.success(success)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  async function buildPdf() {
    const org = await apiFetch<CompanyProfile>("/api/v1/settings/company")
    const blob = await buildCommercialPdf(purchaseOrderPdfDoc(po, org))
    return { blob, fileName: `${po.poNumber}${po.revision ? `-rev${po.revision}` : ""}.pdf` }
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

  const canReceive = ["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)
  const canEdit = ["DRAFT", "PENDING_APPROVAL", "APPROVED"].includes(po.status)
  const canAcknowledge = ["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)
  const baseRate = po.exchangeRate ? Number(po.exchangeRate) : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{po.poNumber}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
            {po.revision > 0 && <StatusBadge label={`Revision ${po.revision}`} tone="info" />}
            {po.acknowledgedAt && <StatusBadge label="Acknowledged by supplier" tone="success" />}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {po.supplier.name} · {formatMoney(totals.total, po.currency)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={downloadPdf} disabled={downloading}>
            <Download className="size-4" /> {downloading ? "Preparing..." : "PDF"}
          </Button>
          {!["DRAFT", "PENDING_APPROVAL", "REJECTED", "CANCELLED"].includes(po.status) && (
            <EmailDocumentButton
              entityType="PurchaseOrder"
              entityId={po.id}
              label={po.status === "APPROVED" ? "Email to supplier" : "Email"}
              defaultTo={po.supplier.contacts.map((c) => c.email)}
              defaultSubject={`Purchase order ${po.poNumber}${po.revision ? ` (revision ${po.revision})` : ""}`}
              defaultMessage={`Dear ${po.supplier.contacts[0]?.name ?? po.supplier.name},\n\nPlease find attached purchase order ${po.poNumber}. Kindly confirm receipt and the expected delivery date.\n\nThank you.`}
              buildPdf={buildPdf}
              onSent={() => queryClient.invalidateQueries({ queryKey: ["purchase-orders"] })}
            />
          )}
          {canEdit && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/procurement/purchase-orders/${id}/edit`} />} nativeButton={false}>
              <Pencil className="size-4" /> {po.status === "DRAFT" ? "Edit" : "Amend"}
            </Button>
          )}
          {po.status === "DRAFT" && (
            <Button size="sm" onClick={() => run(() => submitMutation.mutateAsync(), "PO submitted")} disabled={submitMutation.isPending}>
              Submit for approval
            </Button>
          )}
          {po.status === "PENDING_APPROVAL" && (
            <>
              <Button
                size="sm"
                onClick={() => run(() => decideMutation.mutateAsync({ decision: "APPROVED" }), "Approved")}
                disabled={decideMutation.isPending}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => run(() => decideMutation.mutateAsync({ decision: "REJECTED" }), "Rejected")}
                disabled={decideMutation.isPending}
              >
                Reject
              </Button>
            </>
          )}
          {po.status === "APPROVED" && (
            <Button size="sm" onClick={() => run(() => sendMutation.mutateAsync(), "Marked as sent to supplier")} disabled={sendMutation.isPending}>
              <Send className="size-4" /> Mark as sent
            </Button>
          )}
          {canAcknowledge && !showAckForm && (
            <Button size="sm" variant="outline" onClick={() => setShowAckForm(true)}>
              {po.acknowledgedAt ? "Update acknowledgement" : "Record acknowledgement"}
            </Button>
          )}
          {canReceive && !showReceiveForm && (
            <Button size="sm" variant="outline" onClick={() => setShowReceiveForm(true)}>
              Receive goods
            </Button>
          )}
          {po.lines.some((l) => Number(l.receivedQty) > 0) && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/procurement/purchase-orders/${id}/return`} />} nativeButton={false}>
              Return to supplier
            </Button>
          )}
        </div>
      </div>

      {po.contractChecks.length > 0 && (
        <Card className="border-amber/40">
          <CardContent className="space-y-2 pt-6 text-sm">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <AlertTriangle className="size-4 text-amber" /> Prices differ from the contract
            </p>
            <ul className="space-y-1 text-ink-muted">
              {po.contractChecks.map((c, i) => (
                <li key={i}>
                  <span className="text-ink">{c.poLineDescription}</span>: ordered at {c.orderedPrice.toFixed(2)}, contract{" "}
                  {c.contractNumber ?? c.contractTitle} says {c.contractPrice.toFixed(2)} (
                  {c.differencePercent > 0 ? "+" : ""}
                  {c.differencePercent}%){c.currencyMismatch && " · contract is in a different currency"}
                  {c.outsideQuantityRange && " · quantity outside the contract's agreed range"}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {showAckForm && <AcknowledgeForm poId={id} onDone={() => setShowAckForm(false)} />}
      {showReceiveForm && <ReceiveGoodsForm po={po} onDone={() => setShowReceiveForm(false)} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGrid
            items={[
              { label: "Supplier", value: `${po.supplier.name} (${po.supplier.country})` },
              { label: "Order date", value: formatDate(po.orderDate ?? po.createdAt) },
              { label: "Requested delivery", value: po.requestedDeliveryDate ? formatDate(po.requestedDeliveryDate) : null },
              { label: "Promised delivery", value: po.promisedDeliveryDate ? formatDate(po.promisedDeliveryDate) : null },
              { label: "Incoterms", value: incotermText(po.incoterms, po.incotermLocation) },
              { label: "Payment terms", value: paymentTermsLabel(po.paymentTerms) },
              { label: "Currency", value: po.currency },
              { label: "Exchange rate", value: baseRate && baseRate !== 1 ? `1 ${po.currency} = ${baseRate.toPrecision(6)} (base)` : null },
              { label: "Deliver to", value: po.deliveryWarehouse?.name ?? po.deliveryAddress },
              {
                label: "Contract",
                value: po.contract ? (
                  <Link className="hover:text-brand" href={`/dashboard/contracts/${po.contract.id}`}>
                    {po.contract.contractNumber ?? po.contract.title}
                  </Link>
                ) : null,
              },
              { label: "Supplier reference", value: po.supplierReference },
              { label: "Buyer contact", value: [po.buyerContactName, po.buyerContactEmail].filter(Boolean).join(" · ") || null },
              { label: "Sent to supplier", value: po.sentAt ? formatDate(po.sentAt) : null },
              {
                label: "Acknowledged",
                value: po.acknowledgedAt ? `${formatDate(po.acknowledgedAt)}${po.acknowledgementRef ? ` · ref ${po.acknowledgementRef}` : ""}` : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-0 pb-6">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Unit price</th>
                  <th className="px-4 py-3 text-right">Disc.</th>
                  <th className="px-4 py-3 text-right">Tax</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Received</th>
                </tr>
              </thead>
              <tbody>
                {po.lines.map((line) => (
                  <tr key={line.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 text-ink">
                      {line.description}
                      <span className="block text-xs text-ink-faint">
                        {[line.product?.sku, line.requestedDate ? `needed by ${formatDate(line.requestedDate)}` : null].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-muted">
                      {Number(line.qty)} {line.uom ?? ""}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{Number(line.unitPrice).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{line.discountPercent ? `${Number(line.discountPercent)}%` : "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{line.taxRatePercent ? `${Number(line.taxRatePercent)}%` : "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink">{lineAmounts(line).net.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{Number(line.receivedQty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end px-4">
            <TotalsSummary totals={totals} currency={po.currency} />
          </div>
        </CardContent>
      </Card>

      {(po.notes || po.termsAndConditions) && (
        <Card>
          <CardContent className="grid gap-4 pt-6 text-sm sm:grid-cols-2">
            {po.notes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Notes to supplier</p>
                <p className="mt-1 whitespace-pre-wrap text-ink">{po.notes}</p>
              </div>
            )}
            {po.termsAndConditions && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Terms &amp; conditions</p>
                <p className="mt-1 whitespace-pre-wrap text-ink">{po.termsAndConditions}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {po.invoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Supplier invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {po.invoices.map((inv) => (
              <Link
                key={inv.id}
                href={`/dashboard/finance/invoices/${inv.id}`}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted"
              >
                <span className="text-ink">
                  {inv.type === "CREDIT_NOTE" ? "Credit note " : ""}
                  {inv.invoiceNumber}
                </span>
                <span className="text-ink-muted">
                  {formatMoney(inv.amount, inv.currency)} · {inv.status.replace("_", " ").toLowerCase()}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      {(po.shippingNotices?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shipments announced by the supplier</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {po.shippingNotices!.map((n) => (
              <div key={n.id} className="border-b border-border/60 pb-2 last:border-0">
                <p className="text-ink">
                  {n.reference ? `Delivery note ${n.reference}` : "Shipment"} · shipped {n.shipDate ? formatDate(n.shipDate) : formatDate(n.createdAt)}
                  {n.expectedDate && ` · arriving ${formatDate(n.expectedDate)}`}
                </p>
                <p className="text-xs text-ink-muted">
                  {[n.carrierName, n.trackingNumber].filter(Boolean).join(" · ")}
                  {n.lines.length > 0 && ` · ${n.lines.map((l) => `${l.description} × ${l.qty}`).join(", ")}`}
                  {n.notes && ` · ${n.notes}`}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {po.goodsReceipts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Goods receipts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {po.goodsReceipts.map((r) => (
              <div key={r.id} className="space-y-1 border-b border-border/60 pb-2 last:border-0">
                <div className="flex items-center justify-between">
                  <span className="text-ink">Received by {r.receivedBy.name}</span>
                  <span className="text-xs text-ink-muted">{new Date(r.receivedAt).toLocaleString()}</span>
                </div>
                {r.lines
                  .filter((l) => Number(l.qtyReceived) > 0)
                  .map((l, i) => {
                    const pl = po.lines.find((x) => x.id === l.poLineId)
                    const qc = l.qcStatus ?? "NONE"
                    return (
                      <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                        <span>
                          {pl?.description ?? "Line"} × {Number(l.qtyReceived)}
                          {l.lotNumber && ` · lot ${l.lotNumber}`}
                          {l.expiryDate && ` · exp ${l.expiryDate.slice(0, 10)}`}
                        </span>
                        {qc === "PENDING" && <StatusBadge label="In quarantine" tone="warning" />}
                        {qc === "RELEASED" && <StatusBadge label="Inspected, accepted" tone="success" />}
                        {qc === "PARTIAL" && <StatusBadge label={`${Number(l.qtyRejected ?? 0)} rejected`} tone="danger" />}
                        {qc === "REJECTED" && <StatusBadge label="Rejected" tone="danger" />}
                      </div>
                    )
                  })}
              </div>
            ))}
            {po.goodsReceipts.some((r) => r.lines.some((l) => l.qcStatus === "PENDING")) && (
              <Link href="/dashboard/inventory/goods-in" className="text-xs text-brand hover:underline">
                Inspect and release quarantined goods →
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      <LandedCostsCard poId={po.id} poCurrency={po.currency} hasReceipts={po.goodsReceipts.length > 0} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">3-way match</CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorBoundary>
            <Suspense fallback={<Skeleton className="h-24 w-full" />}>
              <ThreeWayMatch poId={id} />
            </Suspense>
          </ErrorBoundary>
        </CardContent>
      </Card>
    </div>
  )
}

function AcknowledgeForm({ poId, onDone }: { poId: string; onDone: () => void }) {
  const mutation = useAcknowledgePurchaseOrder(poId)
  const [ref, setRef] = useState("")
  const [promised, setPromised] = useState("")
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await mutation.mutateAsync({ acknowledgementRef: ref, promisedDeliveryDate: promised, acknowledgedAt: date })
      toast.success("Acknowledgement recorded")
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Supplier acknowledgement</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="ack-date">Acknowledged on</Label>
            <Input id="ack-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ack-ref">Supplier&apos;s order reference</Label>
            <Input id="ack-ref" value={ref} onChange={(e) => setRef(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ack-promised">Promised delivery date</Label>
            <Input id="ack-promised" type="date" value={promised} onChange={(e) => setPromised(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={mutation.isPending}>
              Save
            </Button>
            <Button type="button" variant="outline" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
