"use client"

import { useState } from "react"
import { Suspense } from "react"
import { toast } from "sonner"

import { usePurchaseOrder, useSubmitPurchaseOrder, useDecidePurchaseOrder } from "@/hooks/use-purchase-orders"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { PO_STATUS_CONFIG } from "@/lib/status-config"
import { ReceiveGoodsForm } from "@/components/procurement/receive-goods-form"
import { ThreeWayMatch } from "@/components/procurement/three-way-match"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorBoundary } from "@/components/error-boundary"

export function PoDetail({ id }: { id: string }) {
  const { data: po } = usePurchaseOrder(id)
  const [showReceiveForm, setShowReceiveForm] = useState(false)
  const submitMutation = useSubmitPurchaseOrder(id)
  const decideMutation = useDecidePurchaseOrder(id)
  const config = PO_STATUS_CONFIG[po.status] ?? { label: po.status, tone: "faint" as const }
  const total = po.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0)

  async function handleSubmit() {
    try {
      await submitMutation.mutateAsync()
      toast.success("PO submitted")
    } catch {
      toast.error("Couldn't submit")
    }
  }

  async function handleDecide(decision: "APPROVED" | "REJECTED") {
    try {
      await decideMutation.mutateAsync({ decision })
      toast.success(decision === "APPROVED" ? "Approved" : "Rejected")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record decision")
    }
  }

  const canReceive = ["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{po.poNumber}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {po.supplier.name} · {po.currency} {total.toFixed(2)}
          </p>
        </div>
        <div className="flex gap-2">
          {po.status === "DRAFT" && (
            <Button size="sm" onClick={handleSubmit} disabled={submitMutation.isPending}>
              Submit for approval
            </Button>
          )}
          {po.status === "PENDING_APPROVAL" && (
            <>
              <Button size="sm" onClick={() => handleDecide("APPROVED")} disabled={decideMutation.isPending}>
                Approve
              </Button>
              <Button size="sm" variant="destructive" onClick={() => handleDecide("REJECTED")} disabled={decideMutation.isPending}>
                Reject
              </Button>
            </>
          )}
          {canReceive && !showReceiveForm && (
            <Button size="sm" variant="outline" onClick={() => setShowReceiveForm(true)}>
              Receive goods
            </Button>
          )}
        </div>
      </div>

      {showReceiveForm && <ReceiveGoodsForm po={po} onDone={() => setShowReceiveForm(false)} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Unit price</th>
                <th className="px-4 py-3">Received</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((line) => (
                <tr key={line.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-ink">{line.description}</td>
                  <td className="px-4 py-3 text-ink-muted">{line.qty}</td>
                  <td className="px-4 py-3 text-ink-muted">{line.unitPrice}</td>
                  <td className="px-4 py-3 text-ink-muted">{line.receivedQty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {po.goodsReceipts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Goods receipts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {po.goodsReceipts.map((r) => (
              <div key={r.id} className="flex items-center justify-between">
                <span className="text-ink">Received by {r.receivedBy.name}</span>
                <span className="text-xs text-ink-muted">{new Date(r.receivedAt).toLocaleString()}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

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
