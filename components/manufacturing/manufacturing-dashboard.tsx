"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AlarmClock, ArrowRight, CalendarCheck, Factory, Gauge, PackageX, Radio, ShieldCheck } from "lucide-react"

import { useManufacturingDashboard, type ManufacturingDashboardResponse, type ScheduledOrder } from "@/hooks/use-manufacturing-dashboard"
import { AgentAssistPanel } from "@/components/agents/agent-assist-panel"
import { KpiCard, type KpiAccent } from "@/components/control-tower/kpi-card"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { CHART_COLOR } from "@/lib/chart-colors"
import { cn } from "@/lib/utils"

const DAY = 86_400_000

/** The commonly cited world-class OEE benchmarks (Nakajima / TPM): 90% × 95% × 99.9% ≈ 85%. */
const WORLD_CLASS = { oee: 85, availability: 90, performance: 95, quality: 99.9, scheduleAdherence: 95, firstPassYield: 99, scrapRate: 1 }

const pct = (value: number | null) => (value == null ? "—" : `${value}%`)
const versus = (value: number | null, target: number, higherIsBetter = true): KpiAccent => (value == null ? "secondary" : (higherIsBetter ? value >= target : value <= target) ? "success" : (higherIsBetter ? value >= target * 0.85 : value <= target * 3) ? "warning" : "danger")
const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "—")
const titleCase = (status: string) => status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())

function useSecondsSince(timestamp: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return timestamp ? Math.max(0, Math.round((now - timestamp) / 1000)) : 0
}

export function ManufacturingDashboard() {
  const { data, isLoading, isError, isFetching, dataUpdatedAt } = useManufacturingDashboard()
  const secs = useSecondsSince(dataUpdatedAt)

  if (isLoading) return <Skeleton className="h-[720px] w-full rounded-xl" />
  if (isError || !data) return <p className="rounded-xl border border-border p-6 text-sm text-ink-muted">The manufacturing dashboard couldn&apos;t be loaded. Try refreshing the page.</p>

  const { kpis, oee } = data
  const noOrders = data.pipeline.every((stage) => stage.count === 0)

  return (
    <div className="space-y-4">
      {noOrders && <GettingStarted hasWorkCenters={data.workCenters.length > 0} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-success" />
            </span>
            Shop-floor performance
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-ink-faint">
            <Radio className={cn("size-3", isFetching && "text-info")} />
            Live · {isFetching ? "refreshing…" : secs < 2 ? "updated just now" : `updated ${secs}s ago`} · last {data.periodDays} days · measured against world-class benchmarks
          </p>
        </div>
        <Pipeline pipeline={data.pipeline} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="OEE" value={pct(oee.oeePercent)} icon={Gauge} accent={versus(oee.oeePercent, WORLD_CLASS.oee)} />
        <KpiCard label="Schedule adherence" value={pct(kpis.scheduleAdherencePercent)} icon={CalendarCheck} accent={versus(kpis.scheduleAdherencePercent, WORLD_CLASS.scheduleAdherence)} />
        <KpiCard label="First-pass yield" value={pct(kpis.firstPassYieldPercent)} icon={ShieldCheck} accent={versus(kpis.firstPassYieldPercent, WORLD_CLASS.firstPassYield)} />
        <KpiCard label="Scrap rate" value={pct(kpis.scrapRatePercent)} icon={PackageX} accent={versus(kpis.scrapRatePercent, WORLD_CLASS.scrapRate, false)} />
        <KpiCard label={`In progress · ${kpis.wipUnits.toLocaleString()} units`} value={String(kpis.inProgress)} icon={Factory} accent="orange" href="/dashboard/manufacturing/production-orders" />
        <KpiCard label="Late orders" value={String(kpis.lateOrders)} icon={AlarmClock} accent={kpis.lateOrders > 0 ? "danger" : "success"} href="/dashboard/manufacturing/production-orders" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <OeeCard data={data} />
        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Production schedule</CardTitle>
            <CardDescription>Open orders against their planned dates, latest risk first. The fill shows operations completed.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScheduleGantt orders={data.schedule} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Work-centre load</CardTitle>
            <CardDescription>Queued standard hours on released orders, with efficiency and downtime over the last {data.periodDays} days.</CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            <WorkCenterTable data={data} />
          </CardContent>
        </Card>

        <AgentAssistPanel
          agentKey="manufacturing_maintenance"
          agentName="Manufacturing Agent"
          description="Watches orders, work centres, quality gates and machine uptime."
          insights={data.insights}
          emptyInsights="Nothing needs attention — no late orders, blocked operations or bottlenecks."
          suggestions={["What's blocking production this week — late orders, missing materials or equipment down?", "Which equipment needs maintenance before it causes downtime?", "Review material availability for open production orders"]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Weekly output</CardTitle>
            <CardDescription>
              Units finished per week, good and scrapped. {kpis.completedInPeriod} order{kpis.completedInPeriod === 1 ? "" : "s"} finished in the last {data.periodDays} days
              {kpis.avgCycleDays != null && ` · average cycle ${kpis.avgCycleDays} days`}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ThroughputChart throughput={data.throughput} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Downtime by reason</CardTitle>
            <CardDescription>Equipment downtime logged in the last {data.periodDays} days, largest cause first.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.downtime.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-faint">No equipment downtime was logged in this period.</p>
            ) : (
              <ul className="space-y-3">
                {data.downtime.map((d) => (
                  <li key={d.reason}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate text-ink">{d.reason}</span>
                      <span className="shrink-0 font-medium tabular-nums text-ink">{d.hours} h</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-maroon" style={{ width: `${(d.hours / data.downtime[0].hours) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

const SETUP_STEPS = [
  { label: "Work centres", detail: "The lines, cells or machines work is done at, with labour and machine rates.", href: "/dashboard/manufacturing/work-centers" },
  { label: "Bills of materials", detail: "What each finished product is made from.", href: "/dashboard/manufacturing/boms/new" },
  { label: "Routings", detail: "The operations a product goes through, with standard minutes — this is what OEE and efficiency are measured against.", href: "/dashboard/manufacturing/routings" },
  { label: "Production orders", detail: "Release an order, then start and complete its operations on the shop floor.", href: "/dashboard/manufacturing/production-orders/new" },
]

function GettingStarted({ hasWorkCenters }: { hasWorkCenters: boolean }) {
  return (
    <Card className="border-info/30 bg-info-tint/40">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">This dashboard fills itself in as production is recorded</CardTitle>
        <CardDescription>There are no production orders yet, so every measure below is empty. Set up these four things, in order:</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SETUP_STEPS.map((step, i) => (
            <li key={step.label}>
              <Link href={step.href} className="flex h-full gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:border-secondary-blue/50">
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold", i === 0 && hasWorkCenters ? "bg-success text-white" : "bg-brand text-white")}>{i === 0 && hasWorkCenters ? "✓" : i + 1}</span>
                <span>
                  <span className="block text-sm font-semibold text-ink">{step.label}</span>
                  <span className="block text-xs text-ink-muted">{step.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}

function Pipeline({ pipeline }: { pipeline: ManufacturingDashboardResponse["pipeline"] }) {
  return (
    <ol className="flex flex-wrap items-center gap-1 text-xs" aria-label="Production orders by stage">
      {pipeline.map((stage, i) => (
        <li key={stage.status} className="flex items-center gap-1">
          {i > 0 && <ArrowRight className="size-3 text-ink-faint" aria-hidden />}
          <span className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-ink-muted">
            {titleCase(stage.status)}
            <span className="font-bold tabular-nums text-ink">{stage.count}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

function Meter({ label, value, target, formula }: { label: string; value: number | null; target: number; formula: string }) {
  const met = value != null && value >= target
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular-nums text-ink">
          <span className="font-bold">{pct(value)}</span>
          <span className="text-xs text-ink-faint"> / {target}%</span>
        </span>
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-muted" role="img" aria-label={`${label} ${pct(value)}, world-class benchmark ${target}%`}>
        {value != null && <div className={cn("h-full rounded-full", met ? "bg-success" : value >= target * 0.85 ? "bg-warning" : "bg-danger")} style={{ width: `${Math.min(100, value)}%` }} />}
        {/* The benchmark tick */}
        <span className="absolute -top-1 h-4 w-0.5 rounded-full bg-ink" style={{ left: `${target}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-ink-faint">{value == null ? `No data yet — needs ${formula}` : formula}</p>
    </div>
  )
}

function OeeCard({ data }: { data: ManufacturingDashboardResponse }) {
  const { oee } = data
  const gap = oee.oeePercent == null ? null : Math.round((WORLD_CLASS.oee - oee.oeePercent) * 10) / 10
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Overall equipment effectiveness</CardTitle>
        <CardDescription>Availability × Performance × Quality. The dark tick on each bar is the world-class benchmark.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end gap-3">
          <p className="text-4xl font-bold tabular-nums text-ink">{pct(oee.oeePercent)}</p>
          <div className="pb-1">
            {gap == null ? (
              <StatusBadge label="Not enough data" tone="faint" />
            ) : gap <= 0 ? (
              <StatusBadge label="World class" tone="success" />
            ) : (
              <StatusBadge label={`${gap} pts below world class`} tone={gap <= 15 ? "warning" : "danger"} />
            )}
            <p className="mt-1 text-xs text-ink-faint">Benchmark {WORLD_CLASS.oee}%</p>
          </div>
        </div>
        <Meter label="Availability" value={oee.availabilityPercent} target={WORLD_CLASS.availability} formula="run time ÷ (run time + downtime) on completed operations" />
        <Meter label="Performance" value={oee.performancePercent} target={WORLD_CLASS.performance} formula="standard ÷ actual minutes on completed operations" />
        <Meter label="Quality" value={oee.qualityPercent} target={WORLD_CLASS.quality} formula="good units ÷ total units on finished orders" />
        <p className="border-t border-border pt-3 text-[11px] text-ink-faint">
          Based on {oee.basis.timedOperations} timed operation{oee.basis.timedOperations === 1 ? "" : "s"} ({oee.basis.runHours} h run, {oee.basis.downtimeHours} h downtime) and {oee.basis.finishedOrders} finished order
          {oee.basis.finishedOrders === 1 ? "" : "s"} in the last {data.periodDays} days. Recorded by operators — no machine sensors are connected.
        </p>
      </CardContent>
    </Card>
  )
}

const GANTT_BACK_DAYS = 7
const GANTT_FORWARD_DAYS = 35
const GANTT_ROWS = 10

function ScheduleGantt({ orders }: { orders: ScheduledOrder[] }) {
  const [today] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  })
  if (orders.length === 0) return <p className="py-10 text-center text-sm text-ink-faint">No open production orders. Create one to see it scheduled here.</p>

  const windowStart = today - GANTT_BACK_DAYS * DAY
  const windowEnd = today + GANTT_FORWARD_DAYS * DAY
  const span = windowEnd - windowStart
  const at = (t: number) => Math.min(100, Math.max(0, ((t - windowStart) / span) * 100))
  const weeks = Array.from({ length: Math.ceil((GANTT_BACK_DAYS + GANTT_FORWARD_DAYS) / 7) }, (_, i) => windowStart + i * 7 * DAY)
  const rows = orders.slice(0, GANTT_ROWS)

  return (
    <div>
      <div className="grid grid-cols-[minmax(9rem,13rem)_1fr] gap-x-3">
        <div />
        <div className="relative h-5 border-b border-border text-[11px] text-ink-faint">
          {weeks.map((w) => (
            <span key={w} className="absolute top-0 -translate-x-1/2 whitespace-nowrap first:translate-x-0" style={{ left: `${at(w)}%` }}>
              {shortDate(new Date(w).toISOString())}
            </span>
          ))}
        </div>

        {rows.map((o) => {
          const end = o.end ? new Date(o.end).getTime() : null
          const start = o.start ? new Date(o.start).getTime() : end != null ? end - DAY : null
          const finish = end ?? (start != null ? start + DAY : null)
          const tone = o.late ? "bg-danger" : o.status === "IN_PROGRESS" ? "bg-accent-teal" : o.status === "RELEASED" ? "bg-secondary-blue" : "bg-ink-faint"
          const left = start != null ? at(start) : 0
          const width = start != null && finish != null ? Math.max(1.2, at(finish + DAY) - left) : 0
          const outside = start != null && finish != null && (finish + DAY < windowStart || start > windowEnd)
          return (
            <div key={o.id} className="contents">
              <Link href={`/dashboard/manufacturing/production-orders/${o.id}`} className="min-w-0 border-b border-border/60 py-2 hover:text-secondary-blue">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
                  {o.number}
                  {o.priority === "URGENT" && <span className="text-[10px] font-bold uppercase text-danger">Urgent</span>}
                </p>
                <p className="truncate text-[11px] text-ink-muted">
                  {o.product} × {o.qty.toLocaleString()}
                </p>
              </Link>
              <div className="relative border-b border-border/60 py-2">
                {/* Today */}
                <span className="absolute inset-y-0 w-px bg-ink/40" style={{ left: `${at(today)}%` }} aria-hidden />
                {start == null ? (
                  <span className="absolute top-1/2 left-1 -translate-y-1/2 text-[11px] text-ink-faint">Not scheduled</span>
                ) : outside ? (
                  <span className="absolute top-1/2 left-1 -translate-y-1/2 text-[11px] text-ink-faint">
                    {shortDate(o.start)} – {shortDate(o.end)} (outside this window)
                  </span>
                ) : (
                  <div
                    // The planned span, faint; the solid fill drawn over it below is the share of operations done.
                    className={cn("absolute top-1/2 h-5 -translate-y-1/2 rounded opacity-35", tone)}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    title={`${o.number}: ${shortDate(o.start)} – ${shortDate(o.end)} · ${titleCase(o.status)}${o.late ? " · late" : ""}${o.progress != null ? ` · ${Math.round(o.progress * 100)}% of operations done` : ""}${o.currentStep ? ` · now at ${o.currentStep}` : ""}`}
                  />
                )}
                {start != null && !outside && (
                  <div className={cn("pointer-events-none absolute top-1/2 h-5 -translate-y-1/2 rounded-l", width * (o.progress ?? 0) >= width - 0.01 && "rounded-r", tone)} style={{ left: `${left}%`, width: `${width * (o.progress ?? 0)}%` }} />
                )}
                {o.customerDate && (
                  <span
                    className={cn("absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-card", o.customerAtRisk ? "bg-danger" : "bg-ink")}
                    style={{ left: `${at(new Date(o.customerDate).getTime())}%` }}
                    title={`Customer delivery date ${shortDate(o.customerDate)}${o.customerAtRisk ? " — at risk" : ""}`}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
        <LegendSwatch className="bg-accent-teal" label="In progress" />
        <LegendSwatch className="bg-secondary-blue" label="Released" />
        <LegendSwatch className="bg-ink-faint" label="Draft" />
        <LegendSwatch className="bg-danger" label="Past planned completion" />
        <span className="flex items-center gap-1.5">
          <span className="size-2 rotate-45 bg-ink" /> Customer delivery date
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-px bg-ink/60" /> Today
        </span>
        {orders.length > rows.length && (
          <Link href="/dashboard/manufacturing/production-orders" className="ml-auto font-medium text-secondary-blue hover:underline">
            +{orders.length - rows.length} more orders
          </Link>
        )}
      </div>
    </div>
  )
}

function LegendSwatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-2.5 w-4 rounded-sm", className)} />
      {label}
    </span>
  )
}

function WorkCenterTable({ data }: { data: ManufacturingDashboardResponse }) {
  const rows = [...data.workCenters].sort((a, b) => b.queuedHours - a.queuedHours)
  if (rows.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-ink-faint">
        No work centres yet.{" "}
        <Link href="/dashboard/manufacturing/work-centers" className="font-medium text-secondary-blue hover:underline">
          Add one
        </Link>{" "}
        to track load and efficiency.
      </p>
    )
  }
  const max = Math.max(1, ...rows.map((r) => r.queuedHours))
  return (
    <div className="max-h-[420px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card text-left text-xs font-semibold uppercase tracking-wide text-ink-faint">
          <tr className="border-b border-border">
            <th className="px-4 py-2">Work centre</th>
            <th className="px-2 py-2">Queued load</th>
            <th className="px-2 py-2 text-right">Running</th>
            <th className="px-2 py-2 text-right">Efficiency</th>
            <th className="px-4 py-2 text-right">Downtime</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id} className="border-b border-border/60">
              <td className="px-4 py-2.5">
                <span className="font-medium text-ink">{w.name}</span>
                {w.bottleneck && <StatusBadge label="Bottleneck" tone="danger" className="ml-2 px-2 py-0.5" />}
                <span className="block text-[11px] text-ink-faint">
                  {w.equipment} machine{w.equipment === 1 ? "" : "s"}
                </span>
              </td>
              <td className="px-2 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", w.bottleneck ? "bg-danger" : "bg-orange")} style={{ width: `${(w.queuedHours / max) * 100}%` }} />
                  </div>
                  <span className="whitespace-nowrap tabular-nums text-ink-muted">
                    {w.queuedHours} h · {w.queued} op{w.queued === 1 ? "" : "s"}
                  </span>
                </div>
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums text-ink-muted">{w.running}</td>
              <td className={cn("px-2 py-2.5 text-right font-medium tabular-nums", w.efficiencyPercent == null ? "text-ink-faint" : w.efficiencyPercent >= 95 ? "text-success" : w.efficiencyPercent >= 80 ? "text-warning" : "text-danger")}>
                {w.efficiencyPercent == null ? "—" : `${w.efficiencyPercent}%`}
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums text-ink-muted">{w.downtimeHours ? `${w.downtimeHours} h` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ThroughputChart({ throughput }: { throughput: ManufacturingDashboardResponse["throughput"] }) {
  if (throughput.every((w) => w.units === 0 && w.scrap === 0)) return <p className="py-10 text-center text-sm text-ink-faint">No production orders were finished in the last {throughput.length} weeks.</p>
  const chartData = throughput.map((w) => ({ ...w, label: shortDate(w.week) }))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="#DDE3EA" />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={{ stroke: "#DDE3EA" }} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} width={44} allowDecimals={false} />
        <Tooltip cursor={{ fill: "rgba(30,42,94,0.05)" }} labelFormatter={(label) => `Week of ${label}`} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(value) => <span className="text-ink-muted">{value}</span>} />
        <Bar dataKey="units" name="Good units" stackId="output" fill={CHART_COLOR.blue} stroke="#FFFFFF" strokeWidth={1} />
        <Bar dataKey="scrap" name="Scrapped units" stackId="output" fill={CHART_COLOR.orange} stroke="#FFFFFF" strokeWidth={1} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
