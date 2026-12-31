"use client"

import { useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { Anchor, ArrowRight, Clock, Gauge, Globe2, MapPinned, Plane, Radio, Route, Ship, TrainFront, Truck } from "lucide-react"

import { useLogisticsMovements, type Movement } from "@/hooks/use-logistics-movements"
import { AgentAssistPanel } from "@/components/agents/agent-assist-panel"
import { KpiCard } from "@/components/control-tower/kpi-card"
import { MOVEMENT_COLORS, MOVEMENT_STATE_LABELS, movementColorKey } from "@/components/logistics/movement-states"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

// maplibre reads window/document at import time — browser only.
const MovementsMap = dynamic(() => import("@/components/logistics/movements-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[480px] w-full rounded-xl" />,
})

const MODE_ICONS: Record<string, typeof Ship> = { sea: Ship, air: Plane, road: Truck, rail: TrainFront }
const MODES = ["all", "sea", "air", "road", "rail"] as const
const VIEWS = [
  { key: "active", label: "Active" },
  { key: "delayed", label: "Past ETA" },
  { key: "all", label: "All incl. delivered" },
] as const

const STATE_TONES: Record<keyof typeof MOVEMENT_COLORS, StatusTone> = { onSchedule: "success", delayed: "danger", customs: "warning", planned: "faint", delivered: "info" }

const formatDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "—")

function useSecondsSince(iso: string | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return iso ? Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000)) : 0
}

export function MovementsBoard() {
  const { data, isLoading, isError, isFetching, dataUpdatedAt } = useLogisticsMovements()
  const [mode, setMode] = useState<(typeof MODES)[number]>("all")
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("active")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const secs = useSecondsSince(dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : undefined)

  const visible = useMemo(() => {
    const list = data?.movements ?? []
    return list.filter((m) => (mode === "all" || m.mode === mode) && (view === "all" || (view === "delayed" ? m.delayed : m.state !== "delivered")))
  }, [data, mode, view])

  if (isLoading) return <Skeleton className="h-[640px] w-full rounded-xl" />
  if (isError || !data) return <p className="rounded-xl border border-border p-6 text-sm text-ink-muted">The live movements feed couldn&apos;t be loaded. The rest of the dashboard below is unaffected.</p>

  const { summary } = data
  const selected = visible.find((m) => m.id === selectedId) ?? null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-success" />
            </span>
            Global movements
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-ink-faint">
            <Radio className={cn("size-3", isFetching && "text-info")} />
            Live · {isFetching ? "refreshing…" : secs < 2 ? "updated just now" : `updated ${secs}s ago`} · refreshes every 30s
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented options={VIEWS.map((v) => ({ key: v.key, label: v.label }))} value={view} onChange={setView} label="Shipments shown" />
          <Segmented options={MODES.map((m) => ({ key: m, label: m === "all" ? "All modes" : m[0].toUpperCase() + m.slice(1) }))} value={mode} onChange={setMode} label="Transport mode" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="On the move" value={String(summary.moving)} icon={Route} accent="teal" />
        <KpiCard label="On schedule" value={summary.onSchedulePercent == null ? "—" : `${summary.onSchedulePercent}%`} icon={Gauge} accent={summary.onSchedulePercent != null && summary.onSchedulePercent < 80 ? "danger" : "success"} />
        <KpiCard label="Avg days late" value={summary.delayed ? String(summary.avgDaysLate) : "0"} icon={Clock} accent={summary.delayed ? "danger" : "success"} />
        <KpiCard label="Countries linked" value={String(summary.countries)} icon={Globe2} accent="brightBlue" />
        <KpiCard label="Trade lanes" value={String(summary.lanes)} icon={Anchor} accent="indigo" />
        <KpiCard label="Km in motion" value={summary.distanceKm.toLocaleString()} icon={MapPinned} accent="secondary" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <CardContent className="space-y-3 p-3">
            <MovementsMap movements={visible} selectedId={selectedId} onSelect={setSelectedId} />
            {selected ? (
              <SelectedMovement movement={selected} onClear={() => setSelectedId(null)} />
            ) : (
              <p className="px-1 text-xs text-ink-faint">
                {visible.length} of {summary.tracked} shipments shown. Click a route for details.{" "}
                {summary.gpsTracked > 0 ? `${summary.gpsTracked} positioned from GPS checkpoints; the rest` : "Current positions"} are estimated from each shipment&apos;s stage and schedule — no carrier tracking feed is connected.
                {data.unlocated.length > 0 && ` ${data.unlocated.length} shipment(s) have no mappable origin or destination.`}
              </p>
            )}
          </CardContent>
        </Card>

        <AgentAssistPanel
          agentKey="logistics"
          agentName="Logistics Agent"
          description="Watches every route for delays, stalled departures and customs risk."
          insights={data.insights}
          emptyInsights="Nothing needs attention — every active shipment is on schedule."
          suggestions={["Which shipments are at risk of missing their ETA, and why?", "Review carrier on-time performance and freight cost by lane", "What should I expedite this week?"]}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Live board</CardTitle>
            <CardDescription>Every shipment in this view, most urgent first. Click a row to find it on the map.</CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            <MovementsTable movements={visible} selectedId={selectedId} onSelect={setSelectedId} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Trade lanes</CardTitle>
            <CardDescription>Where your freight runs, busiest first.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.lanes.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-faint">No lanes yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.lanes.map((lane) => {
                  const max = Math.max(...data.lanes.map((l) => l.shipments))
                  return (
                    <li key={lane.key}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="min-w-0 truncate font-medium text-ink">
                          {lane.from} <ArrowRight className="inline size-3 text-ink-faint" /> {lane.to}
                        </span>
                        <span className="shrink-0 tabular-nums text-ink-muted">
                          {lane.active} active{lane.delayed > 0 && <span className="font-semibold text-danger"> · {lane.delayed} late</span>}
                        </span>
                      </div>
                      <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${lane.shipments} shipments, ${lane.delayed} late`}>
                        <span className="bg-danger" style={{ width: `${(lane.delayed / max) * 100}%` }} />
                        <span className="bg-accent-teal" style={{ width: `${((lane.shipments - lane.delayed) / max) * 100}%` }} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-faint">
                        {lane.shipments} shipment{lane.shipments === 1 ? "" : "s"} · {lane.modes.join(", ")}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Segmented<T extends string>({ options, value, onChange, label }: { options: { key: T; label: string }[]; value: T; onChange: (key: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-border bg-card p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn("rounded-md px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink", value === o.key && "bg-brand text-white hover:text-white")}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function StateBadge({ movement }: { movement: Movement }) {
  const key = movementColorKey(movement)
  return <StatusBadge label={movement.delayed ? `${movement.daysLate}d late` : MOVEMENT_STATE_LABELS[key].split(",")[0]} tone={STATE_TONES[key]} />
}

function ProgressBar({ movement }: { movement: Movement }) {
  const key = movementColorKey(movement)
  const percent = Math.round(movement.progress * 100)
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${percent}% of the route`}>
        <div className={cn("h-full rounded-full", key === "delayed" ? "bg-danger" : key === "customs" ? "bg-warning" : key === "delivered" ? "bg-info" : key === "planned" ? "bg-ink-faint" : "bg-success")} style={{ width: `${percent}%` }} />
      </div>
      <span className="w-8 text-xs tabular-nums text-ink-muted">{percent}%</span>
    </div>
  )
}

function MovementsTable({ movements, selectedId, onSelect }: { movements: Movement[]; selectedId: string | null; onSelect: (id: string | null) => void }) {
  const sorted = useMemo(
    () => [...movements].sort((a, b) => b.daysLate - a.daysLate || Number(a.state === "delivered") - Number(b.state === "delivered") || (a.eta ?? "9").localeCompare(b.eta ?? "9")),
    [movements]
  )
  if (sorted.length === 0) return <p className="py-10 text-center text-sm text-ink-faint">No shipments match this view.</p>
  return (
    <div className="max-h-[420px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-card text-left text-xs font-semibold uppercase tracking-wide text-ink-faint">
          <tr className="border-b border-border">
            <th className="px-4 py-2">Shipment</th>
            <th className="px-2 py-2">Route</th>
            <th className="px-2 py-2">Status</th>
            <th className="px-2 py-2">Progress</th>
            <th className="px-2 py-2">ETA</th>
            <th className="px-4 py-2">Carrier</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((m) => {
            const Icon = MODE_ICONS[m.mode] ?? Truck
            return (
              <tr
                key={m.id}
                onClick={() => onSelect(selectedId === m.id ? null : m.id)}
                className={cn("cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/50", selectedId === m.id && "bg-info-tint/50")}
              >
                <td className="px-4 py-2.5">
                  <Link href={m.href} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 font-medium text-ink hover:text-secondary-blue hover:underline">
                    <Icon className="size-4 shrink-0 text-ink-faint" aria-label={m.mode} />
                    {m.reference}
                  </Link>
                  {m.priority === "URGENT" && <span className="text-[11px] font-semibold text-danger">Urgent</span>}
                </td>
                <td className="max-w-56 px-2 py-2.5 text-ink-muted">
                  <span className="block truncate">
                    {m.origin.label} → {m.dest.label}
                  </span>
                  <span className="text-[11px] text-ink-faint">{m.distanceKm.toLocaleString()} km</span>
                </td>
                <td className="px-2 py-2.5">
                  <StateBadge movement={m} />
                  <span className="mt-0.5 block text-[11px] capitalize text-ink-faint">{m.status.replace(/_/g, " ").toLowerCase()}</span>
                </td>
                <td className="px-2 py-2.5">
                  <ProgressBar movement={m} />
                </td>
                <td className={cn("px-2 py-2.5 tabular-nums", m.delayed ? "font-semibold text-danger" : "text-ink-muted")}>{formatDate(m.eta)}</td>
                <td className="max-w-40 truncate px-4 py-2.5 text-ink-muted">{m.carrier ?? <span className="text-ink-faint">Unassigned</span>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function SelectedMovement({ movement: m, onClear }: { movement: Movement; onClear: () => void }) {
  const Icon = MODE_ICONS[m.mode] ?? Truck
  const precisionNote = [m.origin, m.dest].some((p) => p.precision === "country") ? " · an end point is placed at its country centre" : ""
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-ink-faint" aria-label={m.mode} />
        <span className="text-sm font-semibold text-ink">{m.reference}</span>
        <StateBadge movement={m} />
      </div>
      <p className="text-sm text-ink-muted">
        {m.origin.label} → {m.dest.label} · {m.distanceKm.toLocaleString()} km
      </p>
      <p className="text-xs text-ink-muted">
        ETD {formatDate(m.etd)} · ETA {formatDate(m.eta)}
        {m.carrier && ` · ${m.carrier}`}
        {m.containers > 0 && ` · ${m.containers} container${m.containers === 1 ? "" : "s"}`}
      </p>
      <p className="basis-full text-[11px] text-ink-faint">
        {m.position.source === "gps" ? `Position from a GPS checkpoint recorded ${formatDate(m.position.recordedAt)}` : "Position estimated from stage and schedule"}
        {precisionNote}
        {m.legs.length > 0 && ` · Legs: ${m.legs.map((l) => `${l.from}→${l.to} (${l.mode}, ${l.status.replace(/_/g, " ").toLowerCase()})`).join("; ")}`}
      </p>
      <div className="ml-auto flex gap-3 text-xs font-medium">
        <Link href={m.href} className="text-secondary-blue hover:underline">
          Open shipment
        </Link>
        <button type="button" onClick={onClear} className="text-ink-muted hover:text-ink">
          Clear
        </button>
      </div>
    </div>
  )
}
