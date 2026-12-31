"use client"

import Link from "next/link"
import { Factory } from "lucide-react"

import { useProductionOrders } from "@/hooks/use-manufacturing"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { PRODUCTION_ORDER_STATUS_CONFIG } from "@/lib/status-config"

export function ProductionOrdersList() {
  const { data } = useProductionOrders()

  if (data.productionOrders.length === 0) {
    return (
      <EmptyState
        icon={Factory}
        title="No production orders yet"
        description="Create a production order from a BOM to build finished goods."
        action={
          <Button render={<Link href="/dashboard/manufacturing/production-orders/new" />} nativeButton={false}>
            New production order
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
            <th className="px-4 py-3">Order #</th>
            <th className="px-4 py-3">Product</th>
            <th className="px-4 py-3">Warehouse</th>
            <th className="px-4 py-3">Qty</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Scrap</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.productionOrders.map((o) => {
            const config = PRODUCTION_ORDER_STATUS_CONFIG[o.status] ?? { label: o.status, tone: "faint" as const }
            return (
              <tr key={o.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3 font-mono text-xs text-ink-muted">{o.orderNumber ?? "—"}</td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/manufacturing/production-orders/${o.id}`} className="font-medium text-ink hover:text-brand">
                    {o.product.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">{o.warehouse.name}</td>
                <td className="px-4 py-3 tabular-nums text-ink-muted">{o.qty}</td>
                <td className="px-4 py-3 text-ink-muted capitalize">{o.priority.toLowerCase()}</td>
                <td className="px-4 py-3 tabular-nums text-ink-muted">{o.scrapQty}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
