"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Plus, Trophy, Sparkles, Copy, Send, Mail } from "lucide-react"

import { useRfq, useAwardRfq, useSendRfqInvites, type RfqDetail as RfqDetailData } from "@/hooks/use-rfqs"
import { useRfqRecommendation } from "@/hooks/use-ai"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"
import { RFQ_STATUS_CONFIG, QUOTATION_STATUS_CONFIG } from "@/lib/status-config"
import { QuotationForm } from "@/components/procurement/quotation-form"

type Comparison = RfqDetailData["quotations"][number] & {
  linesTotal: number
  costBreakdown: {
    originInland: number
    freight: number
    insurance: number
    duty: number
    portCharges: number
    destinationInland: number
  }
  landedCost: number
}

function quoteComparisonColumns(
  rfqStatus: string,
  lowestLandedCost: number,
  isAwarding: boolean,
  onAward: (quotationId: string) => void
): SheetColumn<Comparison>[] {
  return [
    {
      key: "supplier",
      label: "Supplier",
      render: (q) => {
        const isRecommended = q.status === "SUBMITTED" && q.landedCost === lowestLandedCost
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium text-ink">{q.supplier.name}</span>
            {isRecommended && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                <Trophy className="size-3.5" /> Recommended
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: "scores",
      label: "Quality / Delivery / Risk",
      render: (q) => (
        <span className="text-ink-muted">
          {q.supplier.qualityScore} / {q.supplier.deliveryScore} / {q.supplier.riskScore}
        </span>
      ),
    },
    { key: "linesTotal", label: "Lines total", align: "right", render: (q) => q.linesTotal.toFixed(2) },
    {
      key: "landedCost",
      label: "Landed cost",
      align: "right",
      render: (q) => (
        <div>
          <span className="font-medium text-ink">
            {q.currency} {q.landedCost.toFixed(2)}
          </span>
          {Object.values(q.costBreakdown).some((v) => v > 0) && (
            <p className="mt-0.5 text-right text-xs font-normal text-ink-faint">
              inland {q.costBreakdown.originInland.toFixed(0)} + freight {q.costBreakdown.freight.toFixed(0)} + ins{" "}
              {q.costBreakdown.insurance.toFixed(0)} + duty {q.costBreakdown.duty.toFixed(0)} + port {q.costBreakdown.portCharges.toFixed(0)} +
              inland {q.costBreakdown.destinationInland.toFixed(0)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (q) => {
        const qConfig = QUOTATION_STATUS_CONFIG[q.status] ?? { label: q.status, tone: "faint" as const }
        return <StatusBadge label={qConfig.label} tone={qConfig.tone} />
      },
    },
    {
      key: "actions",
      label: "",
      render: (q) => (
        <>
          {q.status === "SUBMITTED" && rfqStatus !== "AWARDED" && (
            <Button size="sm" variant="outline" onClick={() => onAward(q.id)} disabled={isAwarding}>
              Award
            </Button>
          )}
          {q.status === "AWARDED" && q.purchaseOrders.length === 0 && (
            <Button
              size="sm"
              render={<Link href={`/dashboard/procurement/purchase-orders/new-from-quote?quotationId=${q.id}`} />}
              nativeButton={false}
            >
              Generate PO
            </Button>
          )}
          {q.status === "AWARDED" && q.purchaseOrders.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              render={<Link href={`/dashboard/procurement/purchase-orders/${q.purchaseOrders[0].id}`} />}
              nativeButton={false}
            >
              View {q.purchaseOrders[0].poNumber}
            </Button>
          )}
        </>
      ),
    },
  ]
}

export function RfqDetail({ id }: { id: string }) {
  const { data: rfq } = useRfq(id)
  const [showQuoteForm, setShowQuoteForm] = useState(false)
  const awardMutation = useAwardRfq(id)
  const sendMutation = useSendRfqInvites(id)
  const config = RFQ_STATUS_CONFIG[rfq.status] ?? { label: rfq.status, tone: "faint" as const }

  async function handleSendInvites() {
    try {
      const result = await sendMutation.mutateAsync()
      const sentCount = result.results.filter((r) => r.sent).length
      if (sentCount === result.results.length) {
        toast.success(`RFQ emailed to all ${sentCount} supplier(s)`)
      } else if (sentCount > 0) {
        toast.warning(`Emailed ${sentCount} of ${result.results.length} supplier(s) — the rest have no contact email on file or the send failed`)
      } else {
        toast.error("Couldn't email any suppliers — check contact emails are on file, or Resend delivery")
      }
    } catch {
      toast.error("Couldn't send RFQ invites")
    }
  }

  function copyInviteLink(publicToken: string) {
    const url = `${window.location.origin}/rfq/${publicToken}`
    navigator.clipboard.writeText(url)
    toast.success("Link copied")
  }

  const comparisons = rfq.quotations.map((q) => {
    const linesTotal = q.lines.reduce((sum, line) => {
      const rfqLine = rfq.lines.find((l) => l.id === line.rfqLineId)
      return sum + Number(line.unitPrice) * Number(rfqLine?.qty ?? 0)
    }, 0)
    const costBreakdown = {
      originInland: Number(q.originInlandCost ?? 0),
      freight: Number(q.freightCost ?? 0),
      insurance: Number(q.insuranceCost ?? 0),
      duty: Number(q.dutyCost ?? 0),
      portCharges: Number(q.portChargesCost ?? 0),
      destinationInland: Number(q.destinationInlandCost ?? 0),
    }
    const landedCost = linesTotal + Object.values(costBreakdown).reduce((a, b) => a + b, 0)
    return { ...q, linesTotal, costBreakdown, landedCost }
  })
  const lowestLandedCost = Math.min(...comparisons.filter((c) => c.status === "SUBMITTED").map((c) => c.landedCost), Infinity)
  const submittedCount = comparisons.filter((c) => c.status === "SUBMITTED").length
  const { data: recommendation } = useRfqRecommendation(id, submittedCount >= 2)

  async function handleAward(quotationId: string) {
    try {
      await awardMutation.mutateAsync(quotationId)
      toast.success("RFQ awarded")
    } catch {
      toast.error("Couldn't award — please try again")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{rfq.title}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">{rfq.dueDate ? `Due ${new Date(rfq.dueDate).toLocaleDateString()}` : "No due date"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleSendInvites} disabled={sendMutation.isPending}>
            <Send className="size-4" /> {sendMutation.isPending ? "Sending..." : "Send / resend to suppliers"}
          </Button>
          {(rfq.status === "OPEN" || rfq.status === "QUOTES_RECEIVED") && !showQuoteForm && (
            <Button size="sm" variant="outline" onClick={() => setShowQuoteForm(true)}>
              <Plus className="size-4" /> Record quotation
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Terms</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <p><span className="text-ink-muted">Delivery location:</span> {rfq.deliveryLocation ?? "—"}</p>
          <p><span className="text-ink-muted">Required delivery date:</span> {rfq.requiredDeliveryDate ? new Date(rfq.requiredDeliveryDate).toLocaleDateString() : "—"}</p>
          <p><span className="text-ink-muted">Payment terms requested:</span> {rfq.paymentTermsRequested ?? "—"}</p>
          <p><span className="text-ink-muted">Incoterm:</span> {rfq.incoterm ?? "—"}</p>
          <p><span className="text-ink-muted">Quotation validity required:</span> {rfq.quotationValidityDays != null ? `${rfq.quotationValidityDays} days` : "—"}</p>
        </CardContent>
      </Card>

      {showQuoteForm && <QuotationForm rfq={rfq} onDone={() => setShowQuoteForm(false)} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <SheetTable
            columns={[
              { key: "description", label: "Description" },
              { key: "specification", label: "Specification", render: (l) => l.specification ?? "—" },
              { key: "qty", label: "Qty", align: "right" },
              { key: "uom", label: "UOM" },
            ]}
            rows={rfq.lines}
            getRowKey={(line) => line.id}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invited suppliers</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <SheetTable
            columns={[
              { key: "supplier", label: "Supplier", render: (inv) => inv.supplier.name },
              { key: "status", label: "Status", render: (inv) => <span className="capitalize">{inv.status.toLowerCase()}</span> },
              {
                key: "emailSentAt",
                label: "Email",
                render: (inv) =>
                  inv.emailSentAt ? (
                    <span className="flex items-center gap-1 text-ink-muted">
                      <Mail className="size-3.5" /> Sent {new Date(inv.emailSentAt).toLocaleDateString()}
                    </span>
                  ) : (
                    <span className="text-ink-faint">Not sent</span>
                  ),
              },
              {
                key: "actions",
                label: "",
                render: (inv) => (
                  <Button size="sm" variant="ghost" onClick={() => copyInviteLink(inv.publicToken)}>
                    <Copy className="size-4" /> Copy link
                  </Button>
                ),
              },
            ]}
            rows={rfq.invites}
            getRowKey={(inv) => inv.id}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quote comparison</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0">
          {recommendation?.recommendation && (
            <div className="flex gap-2 rounded-xl bg-muted p-3 text-sm text-ink">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" />
              <p>{recommendation.recommendation}</p>
            </div>
          )}
          {comparisons.length === 0 ? (
            <p className="text-sm text-ink-faint">No quotations recorded yet.</p>
          ) : (
            <SheetTable
              columns={quoteComparisonColumns(rfq.status, lowestLandedCost, awardMutation.isPending, handleAward)}
              rows={comparisons.sort((a, b) => a.landedCost - b.landedCost)}
              getRowKey={(q) => q.id}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
