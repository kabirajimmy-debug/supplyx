"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"

import { useSupplierReturn, useSupplierReturnAction } from "@/hooks/use-returns"
import { SUPPLIER_RETURN_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate } from "@/lib/commerce"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"

export function SupplierReturnDetailView({ id }: { id: string }) {
  const { data: r } = useSupplierReturn(id)
  const act = useSupplierReturnAction(id)
  const s = SUPPLIER_RETURN_STATUS_CONFIG[r.status] ?? { label: r.status, tone: "faint" as const }
  const [carrierName, setCarrier] = useState("")
  const [trackingNumber, setTracking] = useState("")
  const [creditReference, setCreditRef] = useState("")

  async function run(body: Parameters<typeof act.mutateAsync>[0], ok: string) {
    if (body.action === "cancel" && !window.confirm("Cancel this return?")) return
    try {
      await act.mutateAsync(body)
      toast.success(ok)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{r.returnNumber}</h2>
            <StatusBadge label={s.label} tone={s.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {r.supplier.name} · PO{" "}
            <Link href={`/dashboard/procurement/purchase-orders/${r.po.id}`} className="hover:text-brand">
              {r.po.poNumber}
            </Link>{" "}
            · from {r.warehouse.name}
          </p>
        </div>
        {r.status === "DRAFT" && (
          <Button size="sm" variant="outline" onClick={() => run({ action: "cancel" }, "Return cancelled")} disabled={act.isPending}>
            Cancel
          </Button>
        )}
      </div>

      {r.status === "DRAFT" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ship to supplier</CardTitle>
          </CardHeader>
          <CardContent className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="rtv-carrier">Carrier</Label>
              <Input id="rtv-carrier" value={carrierName} onChange={(e) => setCarrier(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rtv-track">Tracking / waybill</Label>
              <Input id="rtv-track" value={trackingNumber} onChange={(e) => setTracking(e.target.value)} />
            </div>
            <Button size="sm" onClick={() => run({ action: "ship", carrierName, trackingNumber }, "Shipped; stock taken out")} disabled={act.isPending}>
              Ship and remove from stock
            </Button>
          </CardContent>
        </Card>
      )}
      {r.status === "SHIPPED" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Supplier&apos;s credit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-ink-muted">
              When the supplier sends their credit note, record it in{" "}
              <Link href="/dashboard/finance/invoices/new" className="text-brand hover:underline">
                Finance
              </Link>{" "}
              as a credit note against their bill, then note its number here to close the return.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rtv-credit">Supplier credit note number</Label>
                <Input id="rtv-credit" value={creditReference} onChange={(e) => setCreditRef(e.target.value)} />
              </div>
              <Button size="sm" onClick={() => run({ action: "credited", creditReference }, "Return closed as credited")} disabled={act.isPending || !creditReference.trim()}>
                Mark credited
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Items</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="py-1">Item</th>
                <th className="py-1 text-right">Qty</th>
                <th className="py-1 pl-4">From</th>
                <th className="py-1 pl-4">Lot</th>
              </tr>
            </thead>
            <tbody>
              {r.lines.map((l) => (
                <tr key={l.id} className="border-t border-border/60">
                  <td className="py-2 text-ink">{l.description}</td>
                  <td className="py-2 text-right tabular-nums text-ink">
                    {Number(l.qty)} {l.uom ?? ""}
                  </td>
                  <td className="py-2 pl-4 text-ink-muted">{l.fromStatus === "REJECTED" ? "Rejected stock" : "Available stock"}</td>
                  <td className="py-2 pl-4 text-ink-muted">{l.lotNumber ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4 pt-6 text-sm sm:grid-cols-2">
          <div>
            <p className="text-ink-muted">Reason</p>
            <p className="text-ink">{r.reason}</p>
            {r.notes && <p className="mt-1 text-ink-muted">{r.notes}</p>}
          </div>
          <div>
            <p className="text-ink-muted">History</p>
            <p className="text-ink">
              Created {formatDate(r.createdAt)} by {r.createdBy.name}
            </p>
            {r.shippedAt && (
              <p className="text-ink">
                Shipped {formatDate(r.shippedAt)}
                {r.carrierName && ` with ${r.carrierName}`}
                {r.trackingNumber && ` · ${r.trackingNumber}`}
              </p>
            )}
            {r.creditedAt && (
              <p className="text-ink">
                Credited {formatDate(r.creditedAt)} · {r.creditReference}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
