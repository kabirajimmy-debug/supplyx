"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"

import { usePendingInspections, useReleaseReceipt, type PendingReceipt } from "@/hooks/use-goods-in"
import { formatDate } from "@/lib/commerce"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

export function GoodsInInspection() {
  const { data, isLoading } = usePendingInspections()
  if (isLoading) return <Skeleton className="h-64 w-full" />
  const receipts = data?.receipts ?? []
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Goods for products marked &quot;Inspect on receipt&quot;, or covered by an incoming inspection plan, wait here in quarantine. They can&apos;t be reserved or shipped until you release them.
        Rejected quantities are held as rejected stock and logged as a non-conformance against the supplier.
      </p>
      {receipts.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-muted">Nothing is waiting for inspection.</CardContent>
        </Card>
      )}
      {receipts.map((r) => (
        <ReceiptCard key={r.id} receipt={r} />
      ))}
    </div>
  )
}

function ReceiptCard({ receipt }: { receipt: PendingReceipt }) {
  const release = useReleaseReceipt()
  const [notes, setNotes] = useState("")
  const [rejected, setRejected] = useState<Record<string, string>>({})

  async function submit(allAccepted: boolean) {
    const lines = receipt.lines.map((l) => {
      const qty = Number(l.qtyReceived)
      const rej = allAccepted ? 0 : Math.min(qty, Math.max(0, Number(rejected[l.id] || 0)))
      return { lineId: l.id, qtyAccepted: Math.round((qty - rej) * 10000) / 10000, qtyRejected: rej }
    })
    try {
      const res = await release.mutateAsync({ id: receipt.id, notes, lines })
      toast.success(res.result === "PASS" ? "Released to available stock" : "Inspection recorded. Rejected goods are on hold and a non-conformance was raised")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record the inspection")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-baseline justify-between gap-2 text-base">
          <span>
            <Link href={`/dashboard/procurement/purchase-orders/${receipt.po.id}`} className="text-brand hover:underline">
              {receipt.po.poNumber}
            </Link>{" "}
            · {receipt.po.supplier.name}
          </span>
          <span className="text-xs font-normal text-ink-muted">
            Received {formatDate(receipt.receivedAt)} by {receipt.receivedBy.name}
            {receipt.warehouse && ` into ${receipt.warehouse.name}`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="py-1">Item</th>
              <th className="py-1">Lot / expiry</th>
              <th className="py-1 text-right">Received</th>
              <th className="w-32 py-1 text-right">Reject qty</th>
            </tr>
          </thead>
          <tbody>
            {receipt.lines.map((l) => (
              <tr key={l.id} className="border-t border-border/60">
                <td className="py-2 text-ink">
                  {l.poLine.description}
                  {l.poLine.product && <span className="ml-1 text-xs text-ink-faint">{l.poLine.product.sku}</span>}
                </td>
                <td className="py-2 text-xs text-ink-muted">
                  {l.lotNumber ?? "—"}
                  {l.expiryDate && ` · ${l.expiryDate.slice(0, 10)}`}
                </td>
                <td className="py-2 text-right tabular-nums text-ink">
                  {Number(l.qtyReceived)} {l.poLine.uom ?? ""}
                </td>
                <td className="py-2 text-right">
                  <Input
                    aria-label={`Rejected quantity of ${l.poLine.description}`}
                    type="number"
                    min="0"
                    max={Number(l.qtyReceived)}
                    step="any"
                    value={rejected[l.id] ?? ""}
                    onChange={(e) => setRejected((x) => ({ ...x, [l.id]: e.target.value }))}
                    placeholder="0"
                    className="ml-auto w-28 text-right"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Inspection notes (what was checked, reason for rejection)" aria-label="Inspection notes" />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => submit(true)} disabled={release.isPending}>
            Accept all
          </Button>
          <Button size="sm" variant="outline" onClick={() => submit(false)} disabled={release.isPending || !Object.values(rejected).some((v) => Number(v) > 0)}>
            Record with rejects
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
