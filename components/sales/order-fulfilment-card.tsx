"use client"

import Link from "next/link"
import { Truck } from "lucide-react"

import type { SalesOrderDetail } from "@/hooks/use-sales"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { DELIVERY_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate } from "@/lib/commerce"

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })

/** Ordered vs reserved vs delivered per line, the order's delivery notes and shipments. */
export function OrderFulfilmentCard({ order }: { order: SalesOrderDetail }) {
  const reservedByLine = new Map<string, number>()
  for (const r of order.reservations) if (r.salesOrderLineId) reservedByLine.set(r.salesOrderLineId, (reservedByLine.get(r.salesOrderLineId) ?? 0) + Number(r.qty))
  const open = ["CONFIRMED", "PARTIALLY_SHIPPED", "INVOICED"].includes(order.status)
  const remainingTotal = order.lines.reduce((s, l) => s + Math.max(0, Number(l.qty) - Number(l.deliveredQty ?? 0)), 0)
  const canDeliver = open && remainingTotal > 0

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">Fulfilment</CardTitle>
        <div className="flex flex-wrap gap-2">
          {order.lines.some((l) => Number(l.deliveredQty ?? 0) - Number(l.returnedQty ?? 0) > 0) && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/sales/orders/${order.id}/return`} />} nativeButton={false}>
              Record return
            </Button>
          )}
          {canDeliver && (
            <Button size="sm" render={<Link href={`/dashboard/sales/orders/${order.id}/deliver`} />} nativeButton={false}>
              <Truck className="size-4" /> Create delivery note
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {order.status === "DRAFT" && <p className="text-sm text-ink-muted">Stock is reserved for this order when you confirm it.</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2 text-right">Ordered</th>
                <th className="px-3 py-2 text-right">Reserved</th>
                <th className="px-3 py-2 text-right">Delivered</th>
                <th className="px-3 py-2 text-right">To deliver</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((l) => {
                const ordered = Number(l.qty)
                const delivered = Number(l.deliveredQty ?? 0)
                const remaining = Math.max(0, ordered - delivered)
                const reserved = reservedByLine.get(l.id) ?? 0
                const short = open && l.productId && remaining > reserved
                return (
                  <tr key={l.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 text-ink">
                      {l.description}
                      {!l.productId && <span className="ml-2 text-xs text-ink-faint">(not stocked)</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt(ordered)}</td>
                    <td className={`px-3 py-2 text-right tabular-nums ${short ? "font-medium text-amber" : "text-ink-muted"}`}>
                      {l.productId ? fmt(reserved) : "—"}
                      {short && <span className="block text-xs">short {fmt(remaining - reserved)}</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink-muted">{fmt(delivered)}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium text-ink">{fmt(remaining)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {order.deliveries.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Delivery notes</p>
            {order.deliveries.map((d) => {
              const st = DELIVERY_STATUS_CONFIG[d.status] ?? { label: d.status, tone: "faint" as const }
              return (
                <Link key={d.id} href={`/dashboard/sales/deliveries/${d.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                  <span className="text-ink">
                    {d.deliveryNumber} <span className="text-xs text-ink-faint">· {formatDate(d.dispatchedAt)} · {d.warehouse.name}</span>
                  </span>
                  <span className="flex items-center gap-2 text-xs text-ink-muted">
                    {d.podReceivedBy && `Received by ${d.podReceivedBy}`} <StatusBadge label={st.label} tone={st.tone} />
                  </span>
                </Link>
              )
            })}
          </div>
        )}

        {order.shipments.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Shipments</p>
            {order.shipments.map((s) => (
              <Link key={s.id} href={`/dashboard/logistics/shipments/${s.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                <span className="text-ink">{s.referenceNumber ?? "Shipment"}</span>
                <span className="text-xs capitalize text-ink-muted">
                  {s.mode} · {s.status.toLowerCase().replace(/_/g, " ")}
                  {s.eta && ` · ETA ${formatDate(s.eta)}`}
                </span>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
