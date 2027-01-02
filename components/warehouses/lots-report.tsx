"use client"

import { useState } from "react"
import Link from "next/link"

import { useLots } from "@/hooks/use-goods-in"
import { useWarehouseOptions } from "@/hooks/use-deliveries"
import { formatDate } from "@/lib/commerce"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/status-badge"
import { Segmented } from "@/components/finance/report-controls"

const STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" }> = {
  AVAILABLE: { label: "Available", tone: "success" },
  QUARANTINE: { label: "Quarantine", tone: "warning" },
  REJECTED: { label: "Rejected", tone: "danger" },
}

export function LotsReport() {
  const [within, setWithin] = useState<"" | "30" | "90">("")
  const [warehouseId, setWarehouseId] = useState("")
  const { data, isLoading } = useLots(within, warehouseId)
  const { data: warehouses } = useWarehouseOptions()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={within}
          onChange={setWithin}
          options={[
            { value: "", label: "All lots" },
            { value: "30", label: "Expiring in 30 days" },
            { value: "90", label: "Expiring in 90 days" },
          ]}
        />
        <select aria-label="Warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2 text-sm">
          <option value="">All warehouses</option>
          {(warehouses?.warehouses ?? []).map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>
      {isLoading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Tile label="Expired lots still in stock" value={data.expired} danger={data.expired > 0} />
            <Tile label="Expiring within 30 days" value={data.expiringIn30} warn={data.expiringIn30 > 0} />
            <Tile label="Lots in quarantine" value={data.quarantined} warn={data.quarantined > 0} />
          </div>
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-4 py-2">Product</th>
                    <th className="px-4 py-2">Lot</th>
                    <th className="px-4 py-2">Warehouse</th>
                    <th className="px-4 py-2">Expiry</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                        No lot-tracked stock{within ? " expiring in that window" : ""}.
                      </td>
                    </tr>
                  )}
                  {data.rows.map((r, i) => (
                    <tr key={i} className="border-b border-border/60">
                      <td className="px-4 py-2">
                        <Link href={`/dashboard/products/${r.productId}`} className="font-medium text-ink hover:text-brand">
                          {r.name}
                        </Link>
                        <p className="text-xs text-ink-faint">{r.sku}</p>
                      </td>
                      <td className="px-4 py-2 text-ink">{r.lotNumber ?? "—"}</td>
                      <td className="px-4 py-2 text-ink-muted">{r.warehouse}</td>
                      <td className="px-4 py-2">
                        {r.expiryDate ? (
                          <span className={r.daysLeft != null && r.daysLeft < 0 ? "font-medium text-destructive" : r.daysLeft != null && r.daysLeft <= 30 ? "font-medium text-amber" : "text-ink"}>
                            {formatDate(r.expiryDate)}
                            <span className="ml-1 text-xs">{r.daysLeft != null && (r.daysLeft < 0 ? `(expired ${-r.daysLeft}d ago)` : `(${r.daysLeft}d)`)}</span>
                          </span>
                        ) : (
                          <span className="text-ink-faint">No expiry</span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <StatusBadge label={STATUS[r.status]?.label ?? r.status} tone={STATUS[r.status]?.tone ?? "warning"} />
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-ink">
                        {r.qty.toLocaleString("en-US", { maximumFractionDigits: 4 })} {r.uom}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <p className="text-xs text-ink-faint">Deliveries of batch-tracked products pick lots first-expiry-first-out automatically; expired lots are never shipped.</p>
        </>
      )}
    </div>
  )
}

function Tile({ label, value, warn, danger }: { label: string; value: number; warn?: boolean; danger?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-ink-muted">{label}</p>
        <p className={`text-2xl font-bold ${danger ? "text-destructive" : warn ? "text-amber" : "text-ink"}`}>{value}</p>
      </CardContent>
    </Card>
  )
}
