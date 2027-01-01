"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Download, Paperclip, Pencil } from "lucide-react"

import { useContract, useContractAction } from "@/hooks/use-contracts"
import type { CompanyProfile } from "@/hooks/use-organization"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"
import { CONTRACT_STATUS_CONFIG, PO_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate, formatMoney, paymentTermsLabel } from "@/lib/commerce"
import { apiFetch } from "@/lib/api-client"
import { buildCommercialPdf } from "@/lib/commercial-documents"
import { contractPdfDoc, incotermText } from "@/lib/document-builders"
import { downloadBlob } from "@/lib/trade-documents"

export function ContractDetailView({ id }: { id: string }) {
  const { data: c } = useContract(id)
  const action = useContractAction(id)
  const [downloading, setDownloading] = useState(false)
  const config = CONTRACT_STATUS_CONFIG[c.status] ?? { label: c.status, tone: "faint" as const }
  const currency = c.currency ?? "USD"
  const value = c.value ? Number(c.value) : null
  const usedPercent = value ? Math.min(100, (c.committedSpend / value) * 100) : null
  // eslint-disable-next-line react-hooks/purity
  const daysLeft = Math.ceil((new Date(c.endDate).getTime() - Date.now()) / 86_400_000)

  async function run(a: "activate" | "terminate" | "renew", message: string) {
    try {
      await action.mutateAsync(a)
      toast.success(message)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  async function downloadPdf() {
    setDownloading(true)
    try {
      const org = await apiFetch<CompanyProfile>("/api/v1/settings/company")
      downloadBlob(await buildCommercialPdf(contractPdfDoc(c, org)), `${c.contractNumber ?? "contract"}${c.version > 1 ? `-v${c.version}` : ""}.pdf`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't build the PDF")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{c.title}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
            {c.version > 1 && <StatusBadge label={`Version ${c.version}`} tone="info" />}
            {c.status === "ACTIVE" && daysLeft >= 0 && daysLeft <= Math.max(c.noticePeriodDays ?? 0, 30) && (
              <StatusBadge label={`Ends in ${daysLeft}d`} tone="warning" />
            )}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {c.contractNumber} · {c.supplier.name} · {formatDate(c.startDate)} – {formatDate(c.endDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={downloadPdf} disabled={downloading}>
            <Download className="size-4" /> {downloading ? "Preparing..." : "PDF"}
          </Button>
          {c.documentUrl && (
            <Button size="sm" variant="outline" render={<a href={c.documentUrl} target="_blank" rel="noreferrer" />} nativeButton={false}>
              <Paperclip className="size-4" /> Signed copy
            </Button>
          )}
          {c.status !== "TERMINATED" && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/contracts/${id}/edit`} />} nativeButton={false}>
              <Pencil className="size-4" /> {c.status === "DRAFT" ? "Edit" : "Amend"}
            </Button>
          )}
          {c.status === "DRAFT" && (
            <Button size="sm" onClick={() => run("activate", "Contract is now active")} disabled={action.isPending}>
              Activate
            </Button>
          )}
          {(c.status === "ACTIVE" || c.status === "EXPIRED") && (
            <Button size="sm" variant="outline" onClick={() => run("renew", `Renewed for ${c.renewalTermMonths ?? 12} months`)} disabled={action.isPending}>
              Renew
            </Button>
          )}
          {c.status === "ACTIVE" && (
            <Button size="sm" variant="destructive" onClick={() => run("terminate", "Contract terminated")} disabled={action.isPending}>
              Terminate
            </Button>
          )}
        </div>
      </div>

      {value !== null && (
        <Card>
          <CardContent className="space-y-2 pt-6">
            <div className="flex justify-between text-sm">
              <span className="text-ink-muted">Committed spend under this contract (excl. tax)</span>
              <span className="tabular-nums text-ink">
                {formatMoney(c.committedSpend, currency)} of {formatMoney(value, currency)}
              </span>
            </div>
            <Progress value={usedPercent ?? 0} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Terms</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGrid
            items={[
              { label: "Supplier", value: `${c.supplier.name} (${c.supplier.country})` },
              { label: "Type", value: c.type },
              { label: "Owner", value: c.ownerName },
              { label: "Value", value: value !== null ? formatMoney(value, currency) : null },
              { label: "Payment terms", value: paymentTermsLabel(c.paymentTerms) },
              { label: "Incoterms", value: incotermText(c.incoterm, c.incotermLocation) },
              { label: "Renewal", value: c.autoRenew ? `Automatic, ${c.renewalTermMonths ?? 12} months` : "Manual" },
              { label: "Notice period", value: c.noticePeriodDays !== null ? `${c.noticePeriodDays} days` : null },
              { label: "Liability cap", value: c.liabilityCap ? formatMoney(c.liabilityCap, currency) : null },
              { label: "Governing law", value: c.governingLaw },
              { label: "Jurisdiction", value: c.jurisdiction },
              { label: "Dispute resolution", value: c.disputeResolution },
              {
                label: "Signed",
                value: c.signedAt
                  ? `${formatDate(c.signedAt)}${c.buyerSignatoryName ? ` · ${c.buyerSignatoryName}` : ""}${c.supplierSignatoryName ? ` / ${c.supplierSignatoryName}` : ""}`
                  : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {[c.terms, c.priceAdjustment, c.serviceLevels, c.penaltyClause].some(Boolean) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Clauses</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            {[
              ["Scope and general terms", c.terms],
              ["Price adjustment", c.priceAdjustment],
              ["Service levels", c.serviceLevels],
              ["Penalties", c.penaltyClause],
            ]
              .filter(([, body]) => body)
              .map(([title, body]) => (
                <div key={title}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-ink">{body}</p>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Agreed price list</CardTitle>
        </CardHeader>
        <CardContent className="p-0 pb-2">
          {c.items.length === 0 ? (
            <p className="px-6 pb-4 text-sm text-ink-faint">No prices agreed on this contract yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3 text-right">Unit price</th>
                    <th className="px-4 py-3">Quantity range</th>
                    <th className="px-4 py-3 text-right">Lead time</th>
                  </tr>
                </thead>
                <tbody>
                  {c.items.map((i) => (
                    <tr key={i.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-ink">
                        {i.description}
                        {i.product && <span className="block text-xs text-ink-faint">{i.product.sku}</span>}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {formatMoney(i.unitPrice, currency)} / {i.uom ?? "unit"}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        {[i.minQty && `min ${Number(i.minQty)}`, i.maxQty && `max ${Number(i.maxQty)}`].filter(Boolean).join(" · ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-ink-muted">{i.leadTimeDays ? `${i.leadTimeDays} days` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Purchase orders under this contract</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          {c.purchaseOrders.length === 0 ? (
            <p className="text-ink-faint">None yet. Choose this contract when creating a purchase order.</p>
          ) : (
            c.purchaseOrders.map((po) => {
              const s = PO_STATUS_CONFIG[po.status] ?? { label: po.status, tone: "faint" as const }
              return (
                <Link key={po.id} href={`/dashboard/procurement/purchase-orders/${po.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted">
                  <span className="text-ink">{po.poNumber}</span>
                  <span className="flex items-center gap-2 text-ink-muted">
                    {formatDate(po.createdAt)} <StatusBadge label={s.label} tone={s.tone} />
                  </span>
                </Link>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}
