"use client"

import Link from "next/link"
import { ClipboardList } from "lucide-react"

import { useSalesOrders } from "@/hooks/use-sales"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { SALES_ORDER_STATUS_CONFIG } from "@/lib/status-config"
import { documentTotals, formatDate, formatMoney } from "@/lib/commerce"

export function SalesOrdersList() {
  const { data } = useSalesOrders()
  if (data.salesOrders.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No sales orders yet"
        description="Record customer orders, send order confirmations and invoice them."
        action={
          <Button render={<Link href="/dashboard/sales/orders/new" />} nativeButton={false}>
            New sales order
          </Button>
        }
      />
    )
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Order</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Order date</th>
            <th className="px-4 py-3">Delivery by</th>
            <th className="px-4 py-3 text-right">Total</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.salesOrders.map((o) => {
            const s = SALES_ORDER_STATUS_CONFIG[o.status] ?? { label: o.status, tone: "faint" as const }
            return (
              <tr key={o.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/sales/orders/${o.id}`} className="font-medium text-ink hover:text-brand">
                    {o.orderNumber}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">
                  {o.customer.name} <span className="text-ink-faint">({o.customer.country})</span>
                </td>
                <td className="px-4 py-3 text-ink-muted">{formatDate(o.orderDate)}</td>
                <td className="px-4 py-3 text-ink-muted">{o.requestedDeliveryDate ? formatDate(o.requestedDeliveryDate) : "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums text-ink">{formatMoney(documentTotals(o.lines, { shipping: o.shippingCost }).total, o.currency)}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={s.label} tone={s.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
