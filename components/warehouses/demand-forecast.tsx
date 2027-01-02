"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiFetch } from "@/lib/api-client"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

interface Row {
  productId: string
  sku: string
  name: string
  uom: string
  history: { month: string; qty: number }[]
  forecast: { month: string; qty: number }[]
  trendPercent: number | null
  onHand: number
  onOrder: number
  daysOfCover: number | null
  leadTimeDays: number
  leadTimeSource: string
  reorderPoint: number | null
  safetyStock: number | null
  suggestedReorderPoint: number
  suggestedSafetyStock: number
  suggestedOrderQty: number
  supplierName: string | null
}
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 })
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleString("en-GB", { month: "short", timeZone: "UTC" })

export function DemandForecast() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ["forecast"], queryFn: () => apiFetch<{ months: string[]; forecastMonths: string[]; rows: Row[] }>("/api/v1/forecast") })
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const apply = useMutation({
    mutationFn: (items: { productId: string; reorderPoint: number; safetyStock: number }[]) => apiFetch<{ updated: number }>("/api/v1/forecast", { method: "POST", body: JSON.stringify({ items }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["forecast"] }),
  })

  if (isLoading || !data) return <Skeleton className="h-96 w-full" />
  const rows = data.rows
  const changed = rows.filter((r) => r.reorderPoint !== r.suggestedReorderPoint || r.safetyStock !== r.suggestedSafetyStock)

  async function applyPicked() {
    const items = rows.filter((r) => picked.has(r.productId)).map((r) => ({ productId: r.productId, reorderPoint: r.suggestedReorderPoint, safetyStock: r.suggestedSafetyStock }))
    try {
      const res = await apply.mutateAsync(items)
      toast.success(`Updated reorder points on ${res.updated} product${res.updated === 1 ? "" : "s"}`)
      setPicked(new Set())
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update")
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Monthly demand is what left stock over the last 12 months (deliveries, production and other issues, less customer returns). The next three months are forecast from its level and trend.
        Safety stock covers demand swings over the supplier&apos;s lead time at a 95% service level; the reorder point is lead-time demand plus safety stock. Suggested orders cover lead time plus a
        month, net of stock on hand and on order.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={applyPicked} disabled={picked.size === 0 || apply.isPending}>
          Apply suggested reorder points ({picked.size})
        </Button>
        {changed.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setPicked(new Set(changed.map((r) => r.productId)))}>
            Select all {changed.length} with changes
          </Button>
        )}
        <Link href="/dashboard/procurement/replenishment" className="ml-auto text-sm text-brand hover:underline">
          Replenishment advisor →
        </Link>
      </div>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="w-8 px-3 py-2" />
                <th className="px-3 py-2">Product</th>
                {data.months.slice(-6).map((m) => (
                  <th key={m} className="px-2 py-2 text-right">
                    {monthLabel(m)}
                  </th>
                ))}
                {data.forecastMonths.map((m) => (
                  <th key={m} className="bg-brand/5 px-2 py-2 text-right text-brand">
                    {monthLabel(m)}*
                  </th>
                ))}
                <th className="px-3 py-2 text-right">On hand / on order</th>
                <th className="px-3 py-2 text-right">Cover</th>
                <th className="px-3 py-2 text-right">Reorder point</th>
                <th className="px-3 py-2 text-right">Safety stock</th>
                <th className="px-3 py-2 text-right">Order now</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={16} className="px-4 py-8 text-center text-ink-muted">
                    No demand recorded yet. Forecasts appear once stock has been delivered or issued.
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const changedRow = r.reorderPoint !== r.suggestedReorderPoint || r.safetyStock !== r.suggestedSafetyStock
                const low = r.daysOfCover != null && r.daysOfCover < r.leadTimeDays
                return (
                  <tr key={r.productId} className="border-b border-border/60">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.name}`}
                        checked={picked.has(r.productId)}
                        onChange={(e) =>
                          setPicked((s) => {
                            const n = new Set(s)
                            if (e.target.checked) n.add(r.productId)
                            else n.delete(r.productId)
                            return n
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Link href={`/dashboard/products/${r.productId}`} className="font-medium text-ink hover:text-brand">
                        {r.name}
                      </Link>
                      <p className="text-xs text-ink-faint">
                        {r.sku}
                        {r.trendPercent != null && r.trendPercent !== 0 && ` · ${r.trendPercent > 0 ? "▲" : "▼"} ${Math.abs(r.trendPercent)}% vs prior 6 months`}
                      </p>
                    </td>
                    {r.history.slice(-6).map((h) => (
                      <td key={h.month} className="px-2 py-2 text-right tabular-nums text-ink-muted">
                        {h.qty ? fmt(h.qty) : "·"}
                      </td>
                    ))}
                    {r.forecast.map((f) => (
                      <td key={f.month} className="bg-brand/5 px-2 py-2 text-right font-medium tabular-nums text-ink">
                        {fmt(f.qty)}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right tabular-nums text-ink">
                      {fmt(r.onHand)}
                      {r.onOrder > 0 && <span className="text-ink-muted"> / {fmt(r.onOrder)}</span>}
                    </td>
                    <td className={`px-3 py-2 text-right tabular-nums ${low ? "font-medium text-destructive" : "text-ink"}`} title={`Lead time ${r.leadTimeDays} days (${r.leadTimeSource})`}>
                      {r.daysOfCover != null ? `${r.daysOfCover}d` : "—"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <span className="text-ink-muted">{r.reorderPoint ?? "—"}</span>
                      {changedRow && <span className="font-medium text-brand"> → {r.suggestedReorderPoint}</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <span className="text-ink-muted">{r.safetyStock ?? "—"}</span>
                      {changedRow && <span className="font-medium text-brand"> → {r.suggestedSafetyStock}</span>}
                    </td>
                    <td className={`px-3 py-2 text-right tabular-nums ${r.suggestedOrderQty > 0 ? "font-semibold text-ink" : "text-ink-faint"}`}>
                      {r.suggestedOrderQty > 0 ? `${fmt(r.suggestedOrderQty)} ${r.uom}` : "—"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="text-xs text-ink-faint">* forecast. Cover is days of stock at the forecast rate; red when it is shorter than the lead time. Lead time comes from the preferred product source, else the supplier, else 14 days.</p>
    </div>
  )
}
