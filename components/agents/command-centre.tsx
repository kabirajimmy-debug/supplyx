"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Activity, ArrowRight, Bot, CheckCircle2, ClipboardCheck, FileText, Globe2, MapPinned, Radio, Sparkles, Wrench, XCircle } from "lucide-react"

import { useToggleAgent, useWorkforce, type WorkforceAgent, type WorkforceResponse } from "@/hooks/use-agents"
import { AgentChip, AssignmentStatusBadge, actionTypeLabel, agentName, formatDuration } from "@/components/agents/agent-ui"
import { NewAssignmentDialog } from "@/components/agents/new-assignment-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { TableSkeleton } from "@/components/table-skeleton"
import { CHART_COLOR } from "@/lib/chart-colors"
import { cn } from "@/lib/utils"

/** Re-renders once a second so elapsed timers and "updated … ago" stay current between polls. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

function ago(iso: string | null, now: number) {
  if (!iso) return "never"
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 5) return "just now"
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86_400)}d ago`
}

function elapsed(iso: string | null, now: number) {
  if (!iso) return "0:00"
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

function humanizeTool(name: string | null) {
  if (!name) return "a tool"
  return name.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
}

function PulseDot({ className, pulse = true }: { className: string; pulse?: boolean }) {
  return (
    <span className="relative flex size-2.5 shrink-0">
      {pulse && <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", className)} />}
      <span className={cn("relative inline-flex size-2.5 rounded-full", className)} />
    </span>
  )
}

function SourceChip({ label, connected, detail }: { label: string; connected: boolean; detail: string }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-muted/60 px-2.5 py-1 text-xs text-ink-muted" title={detail}>
      <span className={cn("size-1.5 rounded-full", connected ? "bg-success" : "bg-ink-faint")} />
      {label}
      <span className={connected ? "font-medium text-ink" : "text-ink-faint"}>{connected ? "connected" : "not set up"}</span>
    </span>
  )
}

function LiveBar({ data, updatedAt, isFetching, now }: { data: WorkforceResponse; updatedAt: number; isFetching: boolean; now: number }) {
  const working = data.live.running.length
  const secs = Math.max(0, Math.round((now - updatedAt) / 1000))
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 px-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <PulseDot className={working ? "bg-info" : "bg-success"} />
          <div>
            <p className="text-sm font-semibold text-ink">
              {working ? `${working} agent${working > 1 ? "s" : ""} working now` : "All agents standing by"}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-ink-faint">
              <Radio className={cn("size-3", isFetching && "text-info")} />
              Live · {isFetching ? "refreshing…" : secs < 2 ? "updated just now" : `updated ${secs}s ago`} · refreshes every {working ? "3" : "20"}s
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SourceChip label="Google Maps" connected={data.sources.googlePlaces} detail="Google Places supplier search and geocoding (GOOGLE_MAPS_API_KEY)" />
          <SourceChip label="OpenStreetMap" connected={data.sources.geoapify} detail="Geoapify places search, geocoding and map tiles (NEXT_PUBLIC_GEOAPIFY_API_KEY)" />
          <span className="flex items-center gap-1.5 rounded-full bg-muted/60 px-2.5 py-1 text-xs text-ink-muted" title={
              data.sources.engine === "hybrid"
                ? `Agents gather the facts from your own data and map APIs, then ${data.sources.aiProvider ?? "the AI model"} researches the web and writes the analysis. If it is unavailable the data-only report is delivered.`
                : data.sources.engine === "ai"
                  ? "AGENT_ENGINE=ai is set — agents use the AI model, falling back to the data engine if it is unavailable"
                  : "Agents run on your own data and map APIs. No AI model or API key is used."
            }>
            <span className="size-1.5 rounded-full bg-success" />
            Engine
            <span className="font-medium text-ink">{data.sources.engine === "hybrid" ? `data engine + ${data.sources.aiProvider ?? "AI"} analysis` : data.sources.engine === "ai" ? (data.sources.aiProvider ?? "AI model") : "built-in data engine · no AI cost"}</span>
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

function Kpi({ icon: Icon, label, value, href, tone, live }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; href?: string; tone?: string; live?: boolean }) {
  const body = (
    <Card className="h-full transition-colors hover:ring-brand/40">
      <CardContent className="flex items-center gap-3 px-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/60">
          <Icon className={cn("size-[18px]", tone ?? "text-ink-muted")} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-2xl font-bold tabular-nums text-ink">
            {value.toLocaleString()}
            {live && value > 0 && <PulseDot className="bg-info" />}
          </p>
          <p className="text-xs leading-tight text-ink-muted">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
  return href ? <Link href={href}>{body}</Link> : body
}

function TimelineTooltip({ active, payload }: { active?: boolean; payload?: { payload: { label: string; assignments: number; failed: number } }[] }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[var(--shadow-md)]">
      <p className="font-medium text-ink">{d.label}</p>
      <p className="text-ink-muted">
        {d.assignments} assignment{d.assignments === 1 ? "" : "s"}
        {d.failed > 0 && ` · ${d.failed} failed`}
      </p>
    </div>
  )
}

function ActivityChart({ timeline }: { timeline: WorkforceResponse["live"]["timeline"] }) {
  const total = timeline.reduce((s, d) => s + d.assignments, 0)
  const chartData = timeline.map((d) => {
    const date = new Date(`${d.date}T00:00:00Z`)
    return { ...d, tick: date.toLocaleDateString(undefined, { day: "numeric", timeZone: "UTC" }), label: date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) }
  })
  return (
    <Card className="h-full">
      <CardContent className="px-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-ink">Assignments per day</h3>
          <p className="text-xs text-ink-faint">Last 14 days · {total} total</p>
        </div>
        {total === 0 ? (
          <p className="flex h-[150px] items-center justify-center text-sm text-ink-faint">No assignments in the last 14 days.</p>
        ) : (
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={chartData} margin={{ top: 8, right: 4, left: -28, bottom: 0 }} barCategoryGap={3}>
              <CartesianGrid vertical={false} stroke="#DDE3EA" />
              <XAxis dataKey="tick" tick={{ fontSize: 10, fill: "#5B6472" }} axisLine={{ stroke: "#DDE3EA" }} tickLine={false} interval={1} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#5B6472" }} axisLine={false} tickLine={false} />
              <Tooltip content={<TimelineTooltip />} cursor={{ fill: "rgba(37,99,235,0.06)" }} />
              <Bar dataKey="assignments" fill={CHART_COLOR.blue} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}

function LiveOperations({ data, now }: { data: WorkforceResponse; now: number }) {
  return (
    <Card className="h-full">
      <CardContent className="space-y-3 px-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Activity className="size-4 text-info" /> Live operations
          </h3>
          <Link href="/dashboard/agents/assignments" className="text-xs text-brand hover:underline">
            All assignments
          </Link>
        </div>

        {data.live.running.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-5 text-center">
            <p className="text-sm text-ink-muted">Nothing running right now.</p>
            <p className="text-xs text-ink-faint">New assignments appear here the moment an agent picks them up.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {data.live.running.map((a) => (
              <li key={a.id}>
                <Link href={`/dashboard/agents/assignments/${a.id}`} className="block rounded-lg bg-info-tint/40 px-3 py-2.5 hover:bg-info-tint/70">
                  <div className="flex items-center gap-2.5">
                    <AgentChip agentKey={a.agentKey} size="sm" />
                    <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{a.title}</p>
                    <span className="font-mono text-xs tabular-nums text-info">{a.status === "QUEUED" ? "queued" : elapsed(a.startedAt, now)}</span>
                  </div>
                  <p className="mt-0.5 truncate pl-8 text-xs text-ink-muted">{agentName(a.agentKey)}</p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-info/15">
                    <div className="h-full w-1/3 animate-pulse rounded-full bg-info" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Latest activity</p>
          {data.live.activity.length === 0 ? (
            <p className="py-3 text-sm text-ink-faint">No agent activity recorded yet.</p>
          ) : (
            <ol className="max-h-[232px] space-y-0.5 overflow-y-auto pr-1">
              {data.live.activity.map((s) => (
                <li key={s.id}>
                  <Link href={`/dashboard/agents/assignments/${s.assignment.id}`} className="flex items-start gap-2.5 rounded-md px-1.5 py-1.5 hover:bg-muted/50">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted">
                      {s.kind === "error" ? <XCircle className="size-3 text-danger" /> : s.kind === "tool_call" ? <Wrench className="size-3 text-info" /> : <Sparkles className="size-3 text-violet" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs text-ink">
                        <span className="font-medium">{agentName(s.agentKey).replace(/ Agent$/, "")}</span>{" "}
                        {s.kind === "error" ? "hit an error" : s.kind === "tool_call" ? `used ${humanizeTool(s.toolName)}` : "wrote findings"}
                      </span>
                      <span className="block truncate text-[11px] text-ink-faint">{s.assignment.title}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">{ago(s.createdAt, now)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function PendingApprovals({ data, now }: { data: WorkforceResponse; now: number }) {
  return (
    <Card className="h-full">
      <CardContent className="space-y-2 px-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ClipboardCheck className="size-4 text-warning" /> Waiting for your decision
          </h3>
          <Link href="/dashboard/agents/approvals" className="text-xs text-brand hover:underline">
            Approval queue
          </Link>
        </div>
        {data.live.pendingActions.length === 0 ? (
          <p className="py-3 text-sm text-ink-faint">No actions are waiting for approval.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.live.pendingActions.map((a) => (
              <li key={a.id}>
                <Link href="/dashboard/agents/approvals" className="flex items-center gap-2.5 py-2 hover:opacity-80">
                  <AgentChip agentKey={a.agentKey} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{a.title}</span>
                    <span className="block truncate text-[11px] text-ink-faint">{actionTypeLabel(a.actionType)}</span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">{ago(a.createdAt, now)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function AgentStatus({ agent, now }: { agent: WorkforceAgent; now: number }) {
  if (!agent.enabled) return <span className="flex items-center gap-1.5 text-xs text-ink-faint"><PulseDot className="bg-ink-faint" pulse={false} /> Inactive</span>
  if (agent.tools.length === 0) return <span className="flex items-center gap-1.5 text-xs text-warning"><PulseDot className="bg-warning" pulse={false} /> Not in plan</span>
  if (agent.current) return <span className="flex items-center gap-1.5 text-xs font-medium text-info"><PulseDot className="bg-info" /> Working · {elapsed(agent.current.startedAt, now)}</span>
  return <span className="flex items-center gap-1.5 text-xs text-success"><PulseDot className="bg-success" pulse={false} /> Ready</span>
}

export function CommandCentre() {
  const { data, isLoading, isFetching, dataUpdatedAt } = useWorkforce()
  const toggle = useToggleAgent()
  const now = useNow()

  if (isLoading || !data) return <TableSkeleton />
  const disabledKeys = data.agents.filter((a) => !a.enabled || a.tools.length === 0).map((a) => a.key)

  return (
    <div className="space-y-5">
      <LiveBar data={data} updatedAt={dataUpdatedAt} isFetching={isFetching} now={now} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi icon={Bot} label="Active assignments" value={data.overview.activeAssignments} href="/dashboard/agents/assignments" tone="text-info" live />
        <Kpi icon={ClipboardCheck} label="Awaiting your approval" value={data.overview.awaitingApproval} href="/dashboard/agents/approvals" tone="text-warning" />
        <Kpi icon={CheckCircle2} label="Completed (90 days)" value={data.overview.completed90d} tone="text-success" />
        <Kpi icon={XCircle} label="Failed (90 days)" value={data.overview.failed90d} href="/dashboard/agents/assignments" tone="text-danger" />
        <Kpi icon={FileText} label="Agent reports" value={data.overview.reports} href="/dashboard/agents/reports" />
        <Kpi icon={Globe2} label="Discovered suppliers" value={data.overview.discoveredSuppliers} href="/dashboard/agents/sourcing-map" tone="text-violet" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <LiveOperations data={data} now={now} />
        <div className="grid gap-4">
          <ActivityChart timeline={data.live.timeline} />
          <PendingApprovals data={data} now={now} />
          <Link href="/dashboard/agents/sourcing-map">
            <Card className="transition-colors hover:ring-brand/40">
              <CardContent className="flex items-center gap-3 px-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-tint">
                  <MapPinned className="size-[18px] text-violet" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Global Sourcing Map</p>
                  <p className="text-xs text-ink-muted">
                    {data.overview.ownSuppliers.toLocaleString()} of your suppliers and {data.overview.discoveredSuppliers.toLocaleString()} discovered — search map data for more, no AI run needed.
                  </p>
                </div>
                <ArrowRight className="size-4 text-ink-faint" />
              </CardContent>
            </Card>
          </Link>
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Agent workforce</h2>
          <p className="text-xs text-ink-faint">Performance over the last 90 days</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.agents.map((agent) => (
            <Card key={agent.key} className={cn(agent.enabled ? "" : "opacity-60", agent.current && "ring-info/40")}>
              <CardContent className="flex h-full flex-col gap-3 px-4">
                <div className="flex items-start gap-3">
                  <AgentChip agentKey={agent.key} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/dashboard/agents/team/${agent.key}`} className="font-semibold leading-tight text-ink hover:underline">
                      {agent.name}
                    </Link>
                    <p className="text-xs text-ink-muted">{agent.role}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <AgentStatus agent={agent} now={now} />
                  <span className="text-[11px] text-ink-faint">Last active {ago(agent.lastActiveAt, now)}</span>
                </div>

                {agent.current && (
                  <Link href={`/dashboard/agents/assignments/${agent.current.id}`} className="truncate rounded-md bg-info-tint/40 px-2.5 py-1.5 text-xs text-ink hover:bg-info-tint/70">
                    {agent.current.title}
                  </Link>
                )}

                <dl className="grid grid-cols-4 gap-2 text-center">
                  {[
                    ["Tasks", agent.stats.assignments],
                    ["Done", agent.stats.completed],
                    ["Avg time", formatDuration(agent.stats.avgDurationSeconds)],
                    ["Approved", agent.stats.approvalRate == null ? "—" : `${agent.stats.approvalRate}%`],
                  ].map(([label, value]) => (
                    <div key={label as string} className="rounded-lg bg-muted/50 px-1 py-1.5">
                      <dd className="text-sm font-semibold tabular-nums text-ink">{value}</dd>
                      <dt className="text-[10px] uppercase tracking-wide text-ink-faint">{label}</dt>
                    </div>
                  ))}
                </dl>

                {agent.withheldGroups.length > 0 && (
                  <p className="text-xs text-warning">Some capabilities unavailable on your plan: {agent.withheldGroups.join(", ")}</p>
                )}

                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  {data.canManage ? (
                    <label className="flex items-center gap-2 text-xs text-ink-muted">
                      <Checkbox
                        checked={agent.enabled}
                        disabled={toggle.isPending}
                        onCheckedChange={async (c) => {
                          try {
                            await toggle.mutateAsync({ key: agent.key, enabled: !!c })
                            toast.success(`${agent.name} ${c ? "activated" : "deactivated"}`)
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Couldn't update agent")
                          }
                        }}
                      />
                      Active
                    </label>
                  ) : (
                    <span />
                  )}
                  <NewAssignmentDialog
                    defaultAgentKey={agent.key}
                    disabledAgentKeys={disabledKeys}
                    trigger={<Button size="sm" variant="outline" disabled={!agent.enabled || agent.tools.length === 0} />}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Recent assignments</h2>
          <Link href="/dashboard/agents/assignments" className="flex items-center gap-1 text-sm text-brand hover:underline">
            All assignments <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {data.live.recent.map((a) => (
              <Link key={a.id} href={`/dashboard/agents/assignments/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                <AgentChip agentKey={a.agentKey} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                  <p className="truncate text-xs text-ink-faint">
                    {agentName(a.agentKey)} · {ago(a.createdAt, now)}
                  </p>
                </div>
                <AssignmentStatusBadge status={a.status} />
              </Link>
            ))}
            {data.live.recent.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-muted">No assignments yet — give an agent its first task above.</p>}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
