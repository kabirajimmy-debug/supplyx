"use client"

import Link from "next/link"
import { FileText } from "lucide-react"

import { usePurchaseOrders } from "@/hooks/use-purchase-orders"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { PO_STATUS_CONFIG } from "@/lib/status-config"
import { documentTotals, formatMoney } from "@/lib/commerce"

export function PurchaseOrdersList() {
  const { data } = usePurchaseOrders()

  if (data.purchaseOrders.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No purchase orders yet"
        description="Create a purchase order directly, or generate one from an awarded RFQ quotation."
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">PO Number</th>
            <th className="px-4 py-3">Supplier</th>
            <th className="px-4 py-3">Total</th>
            <th className="px-4 py-3">Delivery by</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Created</th>
          </tr>
        </thead>
        <tbody>
          {data.purchaseOrders.map((po) => {
            const config = PO_STATUS_CONFIG[po.status] ?? { label: po.status, tone: "faint" as const }
            const total = documentTotals(po.lines, { shipping: po.shippingCost }).total
            return (
              <tr key={po.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/procurement/purchase-orders/${po.id}`} className="font-medium text-ink hover:text-brand">
                    {po.poNumber}
                  </Link>
                  {po.isBlanket && <span className="ml-2 text-xs text-ink-faint">Blanket</span>}
                </td>
                <td className="px-4 py-3 text-ink-muted">{po.supplier.name}</td>
                <td className="px-4 py-3 tabular-nums text-ink-muted">{formatMoney(total, po.currency)}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {po.promisedDeliveryDate ?? po.requestedDeliveryDate
                    ? new Date((po.promisedDeliveryDate ?? po.requestedDeliveryDate)!).toLocaleDateString()
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
                <td className="px-4 py-3 text-ink-muted">{new Date(po.createdAt).toLocaleDateString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
