"use client"

import Link from "next/link"
import { useDeliveries } from "@/hooks/use-deliveries"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { DELIVERY_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate } from "@/lib/commerce"

export function DeliveriesList() {
  const { data } = useDeliveries()
  if (data.deliveries.length === 0) {
    return <p className="text-sm text-ink-muted">No deliveries yet. Open a confirmed sales order and click &quot;Create delivery note&quot;.</p>
  }
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-3">Delivery</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Warehouse</th>
              <th className="px-4 py-3">Dispatched</th>
              <th className="px-4 py-3">Received by</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.deliveries.map((d) => {
              const st = DELIVERY_STATUS_CONFIG[d.status] ?? { label: d.status, tone: "faint" as const }
              return (
                <tr key={d.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/sales/deliveries/${d.id}`} className="font-medium text-ink hover:text-brand">
                      {d.deliveryNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink">{d.customer.name}</td>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/sales/orders/${d.salesOrder.id}`} className="text-ink-muted hover:text-brand">
                      {d.salesOrder.orderNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{d.warehouse.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{formatDate(d.dispatchedAt)}</td>
                  <td className="px-4 py-3 text-ink-muted">{d.podReceivedBy ?? "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={st.label} tone={st.tone} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}
