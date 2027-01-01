"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertTriangle, CircleAlert } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { useSupplyNetwork } from "@/hooks/use-supply-network"
import { formatMoney } from "@/lib/commerce"
import { SupplyNetworkMapLoader } from "@/components/supply-network/supply-network-map-loader"
import { LAYER_LABELS, LANE_COLORS, NODE_COLORS, TIER_COLORS, type LayerKey } from "@/components/supply-network/map-style"

const SWATCH: Record<LayerKey, React.ReactNode> = {
  suppliers: (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4].map((t) => (
        <span key={t} className="size-2.5 rounded-full" style={{ background: TIER_COLORS[t] }} />
      ))}
    </span>
  ),
  sites: <span className="size-2.5 rounded-full" style={{ background: NODE_COLORS.site }} />,
  warehouses: <span className="size-2.5 rounded-full" style={{ background: NODE_COLORS.warehouse }} />,
  customers: <span className="size-2.5 rounded-full" style={{ background: NODE_COLORS.customer }} />,
  subTier: <span className="w-4 border-t-2 border-dashed" style={{ borderColor: TIER_COLORS[2] }} />,
  lanes: <span className="w-4 border-t-2" style={{ borderColor: LANE_COLORS.normal }} />,
}

export function SupplyNetworkView() {
  const { data, isLoading, error } = useSupplyNetwork()
  const [visible, setVisible] = useState<Record<LayerKey, boolean>>({
    suppliers: true,
    sites: true,
    warehouses: true,
    customers: true,
    subTier: true,
    lanes: true,
  })

  if (isLoading) return <Skeleton className="h-[640px] w-full rounded-xl" />
  if (error || !data) return <p className="text-sm text-destructive">Could not load the supply network{error instanceof Error ? `: ${error.message}` : "."}</p>

  const counts: Record<LayerKey, number> = {
    suppliers: data.nodes.filter((n) => n.kind === "supplier").length,
    sites: data.nodes.filter((n) => n.kind === "site").length,
    warehouses: data.nodes.filter((n) => n.kind === "warehouse").length,
    customers: data.nodes.filter((n) => n.kind === "customer").length,
    subTier: data.edges.filter((e) => e.kind === "sub-tier").length,
    lanes: data.lanes.filter((l) => l.from && l.to).length,
  }
  const approx = data.nodes.filter((n) => n.approximate).length
  const maxSpend = Math.max(...data.spendByCountry.map((s) => s.amount), 1)

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Map layers">
            {(Object.keys(LAYER_LABELS) as LayerKey[]).map((key) => (
              <label key={key} className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={visible[key]} onCheckedChange={(v) => setVisible((s) => ({ ...s, [key]: !!v }))} />
                {SWATCH[key]}
                {LAYER_LABELS[key]}
                <span className="text-xs text-ink-faint">{counts[key]}</span>
              </label>
            ))}
          </div>
          <SupplyNetworkMapLoader network={data} visible={visible} />
          <p className="text-xs text-ink-faint">
            Supplier colour shows tier: darkest = tier 1 (direct), lighter = deeper tiers. A red ring marks a risk score of 70 or more. Red lanes have 30% or more
            shipments delayed; thicker lanes carry more shipments.
            {approx > 0 && ` ${approx} point${approx === 1 ? "" : "s"} placed at a country centre because no address was geocoded.`} Click any point or lane for
            details.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Risks ({data.risks.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {data.risks.length === 0 ? (
              <p className="text-sm text-ink-faint">No network risks detected from the data recorded so far.</p>
            ) : (
              <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {data.risks.map((r, i) => {
                  const Icon = r.severity === "high" ? CircleAlert : AlertTriangle
                  const body = (
                    <div className="flex gap-2.5 rounded-lg border border-border p-2.5">
                      <Icon className={`mt-0.5 size-4 shrink-0 ${r.severity === "high" ? "text-destructive" : "text-amber"}`} aria-hidden />
                      <div>
                        <p className="text-sm font-medium text-ink">
                          <span className="sr-only">{r.severity} severity: </span>
                          {r.title}
                        </p>
                        <p className="text-xs text-ink-muted">{r.detail}</p>
                      </div>
                    </div>
                  )
                  return (
                    <li key={i}>
                      {r.href ? (
                        <Link href={r.href} className="block hover:opacity-80">
                          {body}
                        </Link>
                      ) : (
                        body
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Map data coverage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.coverage.map((c) => (
              <div key={c.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-ink">{c.label}</span>
                  <span className="tabular-nums font-medium text-ink">{c.value === null ? "n/a" : `${c.value}%`}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.value ?? 0} aria-label={c.label}>
                  <div className="h-full rounded-full" style={{ width: `${c.value ?? 0}%`, background: TIER_COLORS[2] }} />
                </div>
                {c.value !== null && c.value < 80 && <p className="mt-0.5 text-xs text-ink-faint">{c.fix}</p>}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Suppliers by tier</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-4 gap-3">
              {data.tierCounts.map((t) => (
                <div key={t.tier} className="rounded-lg border border-border p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <span className="size-2 rounded-full" style={{ background: TIER_COLORS[t.tier] }} />
                    Tier {t.tier === 4 ? "4+" : t.tier}
                  </dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{t.count}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-ink-faint">Tier 2+ suppliers come from sub-supplier links recorded on each supplier&apos;s page.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spend by supplier country (12 months)</CardTitle>
          </CardHeader>
          <CardContent>
            {data.spendByCountry.length === 0 ? (
              <p className="text-sm text-ink-faint">No committed purchase orders in the last 12 months.</p>
            ) : (
              <ul className="space-y-2">
                {data.spendByCountry.slice(0, 8).map((s) => (
                  <li key={s.country} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm" title={`${s.country}: ${formatMoney(s.amount, data.baseCurrency)}`}>
                    <span className="truncate text-ink">{s.country}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full" style={{ width: `${(s.amount / maxSpend) * 100}%`, background: TIER_COLORS[1] }} />
                    </span>
                    <span className="tabular-nums text-ink-muted">{s.percent}%</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Trade lanes (12 months)</CardTitle>
        </CardHeader>
        <CardContent>
          {data.lanes.length === 0 ? (
            <p className="text-sm text-ink-faint">No shipments in the last 12 months.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="px-3 py-2">Lane</th>
                    <th className="px-3 py-2">Modes</th>
                    <th className="px-3 py-2 text-right">Shipments</th>
                    <th className="px-3 py-2 text-right">Delayed</th>
                    <th className="px-3 py-2 text-right">Avg planned transit</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lanes.map((l) => (
                    <tr key={l.key} className="border-b border-border last:border-0">
                      <td className="px-3 py-2 text-ink">
                        {l.origin} → {l.destination}
                        {!(l.from && l.to) && <span className="ml-2 text-xs text-ink-faint">(not on map: no coordinates)</span>}
                      </td>
                      <td className="px-3 py-2 capitalize text-ink-muted">{l.modes.map((m) => m.toLowerCase()).join(", ") || "—"}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink">{l.shipments}</td>
                      <td className={`px-3 py-2 text-right tabular-nums ${l.delayedPercent >= 30 ? "font-medium text-destructive" : "text-ink-muted"}`}>
                        {l.delayed} ({l.delayedPercent}%)
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink-muted">{l.avgPlannedTransitDays !== null ? `${l.avgPlannedTransitDays} d` : "—"}</td>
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
