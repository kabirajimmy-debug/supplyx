"use client"

import Link from "next/link"
import { useSupplierReturns } from "@/hooks/use-returns"
import { SUPPLIER_RETURN_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate } from "@/lib/commerce"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"

export function SupplierReturnsList() {
  const { data } = useSupplierReturns()
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-2">Return</th>
              <th className="px-4 py-2">Supplier</th>
              <th className="px-4 py-2">PO</th>
              <th className="px-4 py-2">Reason</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {data.returns.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No returns to suppliers. Start one from a received purchase order.
                </td>
              </tr>
            )}
            {data.returns.map((r) => {
              const s = SUPPLIER_RETURN_STATUS_CONFIG[r.status] ?? { label: r.status, tone: "faint" as const }
              return (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="px-4 py-2">
                    <Link href={`/dashboard/procurement/returns/${r.id}`} className="font-medium text-brand hover:underline">
                      {r.returnNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-ink">{r.supplier.name}</td>
                  <td className="px-4 py-2">
                    <Link href={`/dashboard/procurement/purchase-orders/${r.po.id}`} className="text-ink hover:text-brand">
                      {r.po.poNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-ink-muted">{r.reason}</td>
                  <td className="px-4 py-2">
                    <StatusBadge label={s.label} tone={s.tone} />
                  </td>
                  <td className="px-4 py-2 text-ink-muted">{formatDate(r.createdAt)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}
