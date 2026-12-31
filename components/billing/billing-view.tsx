"use client"

import { useBilling } from "@/hooks/use-billing"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"

export function BillingView() {
  const { data } = useBilling()

  return (
    <div className="space-y-6">
      {!data.stripeConfigured && (
        <div className="rounded-2xl border border-warning-tint bg-warning-tint p-4 text-sm text-warning">
          Stripe isn&apos;t configured yet (missing <code>STRIPE_SECRET_KEY</code>). Usage is still being recorded
          locally below — nothing is being reported to Stripe or actually charged until it&apos;s set up.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">POs created this period</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{data.usageByType.po_created ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Shipments created this period</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{data.usageByType.shipment_created ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Projected cost (est.)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">${data.projectedCost.toFixed(2)}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice history</CardTitle>
        </CardHeader>
        <CardContent>
          {data.invoices.length === 0 ? (
            <p className="text-sm text-ink-faint">
              {data.stripeConfigured ? "No invoices yet." : "Invoice history appears here once Stripe is configured and connected."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 font-medium text-ink">{inv.id}</td>
                      <td className="px-4 py-3 tabular-nums text-ink-muted">${inv.amount.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge label={inv.status} tone={inv.status === "paid" ? "success" : "warning"} />
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{new Date(inv.created).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
