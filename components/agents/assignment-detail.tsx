"use client"

import Link from "next/link"
import { toast } from "sonner"
import { AlertTriangle, Download, FileText, Loader2, MapPin, RotateCcw } from "lucide-react"

import { useAssignment, useRetryAssignment, useWorkforce, type AgentRunStep } from "@/hooks/use-agents"
import { AgentChip, AssignmentStatusBadge, VERIFICATION_TONES, actionTypeLabel, agentName, formatDateTime, formatDuration } from "@/components/agents/agent-ui"
import { ReportView } from "@/components/agents/report-view"
import { ActionRequestCard } from "@/components/agents/action-request-card"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TableSkeleton } from "@/components/table-skeleton"
import { AGENT_REPORT_TYPE_LABELS, type AgentReportType } from "@/lib/ai/agent-registry"
import { exportAgentReportExcel, exportAgentReportPdf } from "@/lib/export-agent-report"

const TOOL_LABELS: Record<string, string> = {
  web_search: "Searched the web",
  recordDiscoveredSupplier: "Recorded a discovered supplier",
  listSupplierIntelligence: "Reviewed earlier supplier research",
  consultAgent: "Consulted a colleague agent",
  searchMySuppliers: "Searched your supplier records",
}

function stepSummary(step: AgentRunStep) {
  if (step.kind === "error") return "Error"
  if (step.kind === "text") return "Note"
  const name = step.toolName ?? "tool"
  if (name === "web_search") {
    const q = (step.input as { query?: string } | null)?.query
    return q ? `Searched the web: “${q}”` : TOOL_LABELS.web_search
  }
  if (name.startsWith("request")) return `Submitted for approval (${name.replace(/^request/, "")})`
  return TOOL_LABELS[name] ?? `Used ${name}`
}

function StepRow({ step }: { step: AgentRunStep }) {
  const text = step.kind !== "tool_call" ? (step.output as { text?: string; message?: string } | null) : null
  return (
    <li className="flex gap-3 py-3">
      <AgentChip agentKey={step.agentKey} size="sm" />
      <div className="min-w-0 flex-1 text-sm">
        <p className={`font-medium ${step.kind === "error" ? "text-danger" : "text-ink"}`}>{stepSummary(step)}</p>
        {text && <p className="mt-0.5 whitespace-pre-line text-ink-muted">{text.text ?? text.message}</p>}
        {step.kind === "tool_call" && (
          <details className="mt-1 text-xs">
            <summary className="cursor-pointer text-ink-faint hover:text-ink">Input &amp; result</summary>
            <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-muted/60 p-2 text-[11px] text-ink-muted">{JSON.stringify({ input: step.input, output: step.output }, null, 2)}</pre>
          </details>
        )}
      </div>
      <span className="shrink-0 text-xs text-ink-faint">{new Date(step.createdAt).toLocaleTimeString()}</span>
    </li>
  )
}

export function AssignmentDetail({ id }: { id: string }) {
  const { data: a, isLoading, error } = useAssignment(id)
  const { data: workforce } = useWorkforce()
  const retry = useRetryAssignment(id)

  if (isLoading) return <TableSkeleton />
  if (error || !a) return <p className="text-sm text-ink-muted">Assignment not found.</p>

  const working = a.status === "QUEUED" || a.status === "RUNNING"
  const duration = a.startedAt && a.completedAt ? Math.round((new Date(a.completedAt).getTime() - new Date(a.startedAt).getTime()) / 1000) : null
  const pendingApprovals = a.actionRequests.filter((r) => r.status === "PENDING").map((r) => `${r.title} (${actionTypeLabel(r.actionType)})`)
  const reportTypeLabel = AGENT_REPORT_TYPE_LABELS[a.reportType as AgentReportType] ?? a.reportType
  const exportMeta = a.report ? { title: a.title, agentName: agentName(a.agentKey), reportTypeLabel, createdAt: a.report.createdAt, pendingApprovals } : null
  const latest = a.steps[a.steps.length - 1]

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-start gap-3">
            <AgentChip agentKey={a.agentKey} size="lg" />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-ink">{a.title}</h2>
              <p className="text-sm text-ink-muted">
                Lead: {agentName(a.agentKey)}
                {a.collaboratorKeys.length > 0 && ` · Team: ${a.collaboratorKeys.map(agentName).join(", ")}`}
              </p>
              <p className="text-xs text-ink-faint">
                Assigned by {a.createdBy.name} · {formatDateTime(a.createdAt)} · {reportTypeLabel}
                {duration != null && ` · took ${formatDuration(duration)}`}
              </p>
            </div>
            <AssignmentStatusBadge status={a.status} />
          </div>
          <div className="rounded-lg bg-muted/40 p-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Objective</p>
            <p className="whitespace-pre-line text-ink">{a.objective}</p>
            {a.constraints && (
              <>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">Constraints</p>
                <p className="whitespace-pre-line text-ink">{a.constraints}</p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {a.status === "FAILED" && (
              <Button
                size="sm"
                variant="outline"
                disabled={retry.isPending}
                onClick={async () => {
                  try {
                    await retry.mutateAsync()
                    toast.success("Retrying")
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Couldn't retry")
                  }
                }}
              >
                <RotateCcw className="size-4" /> Retry
              </Button>
            )}
            {a.report && exportMeta && (
              <>
                <Button size="sm" variant="outline" onClick={() => exportAgentReportPdf(a.report!.content, exportMeta)}>
                  <FileText className="size-4" /> PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => exportAgentReportExcel(a.report!.content, exportMeta)}>
                  <Download className="size-4" /> Excel
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {working && (
        <Card className="border-info/30 bg-info-tint/40">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-info">
            <Loader2 className="size-4 animate-spin" />
            <div>
              <p className="font-medium">{a.status === "QUEUED" ? "Queued — starting shortly" : `Working — ${a.steps.length} step(s) so far`}</p>
              {latest && <p className="text-xs">Latest: {stepSummary(latest)}</p>}
            </div>
          </CardContent>
        </Card>
      )}

      {a.status === "FAILED" && a.error && (
        <Card className="border-danger/30 bg-danger-tint/40">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-danger">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {a.error}
          </CardContent>
        </Card>
      )}

      {/* Keyed so the tabs remount — and jump to the report — when the report arrives mid-poll. */}
      <Tabs key={a.report ? "report" : "activity"} defaultValue={a.report ? "report" : "activity"}>
        <TabsList>
          <TabsTrigger value="report">Report</TabsTrigger>
          <TabsTrigger value="activity">Activity ({a.steps.length})</TabsTrigger>
          <TabsTrigger value="approvals">Approvals ({a.actionRequests.length})</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers found ({a.supplierIntelligence.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="report">
          {a.report ? (
            <ReportView content={a.report.content} pendingApprovals={pendingApprovals} />
          ) : (
            <p className="py-8 text-center text-sm text-ink-muted">{working ? "The report will appear here when the agent finishes." : "No report was produced."}</p>
          )}
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardContent className="p-4">
              <p className="mb-2 text-xs text-ink-faint">Every tool the agents used, in order — the complete audit trail for this assignment.</p>
              <ol className="divide-y divide-border">
                {a.steps.map((s) => (
                  <StepRow key={s.id} step={s} />
                ))}
              </ol>
              {a.steps.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">No activity yet.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals">
          <div className="space-y-3">
            {a.actionRequests.map((r) => (
              <ActionRequestCard key={r.id} action={r} canManage={!!workforce?.canManage} />
            ))}
            {a.actionRequests.length === 0 && <p className="py-8 text-center text-sm text-ink-muted">The agent didn&apos;t request any actions.</p>}
          </div>
        </TabsContent>

        <TabsContent value="suppliers">
          <div className="grid gap-3 md:grid-cols-2">
            {a.supplierIntelligence.map((r) => (
              <Card key={r.id}>
                <CardContent className="space-y-1 p-4 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink">{r.name}</p>
                    <StatusBadge label={VERIFICATION_TONES[r.verificationStatus].label} tone={VERIFICATION_TONES[r.verificationStatus].tone} />
                  </div>
                  <p className="text-xs text-ink-muted">
                    {r.supplierType.replace("_", " ").toLowerCase()} · {[r.city, r.country].filter(Boolean).join(", ")}
                  </p>
                  {r.productCategories.length > 0 && <p className="text-xs text-ink-faint">{r.productCategories.join(", ")}</p>}
                  <Link href={`/dashboard/agents/sourcing-map?focus=${r.id}`} className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
                    <MapPin className="size-3" /> View on the Global Sourcing Map
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
          {a.supplierIntelligence.length === 0 && <p className="py-8 text-center text-sm text-ink-muted">No suppliers were recorded in this assignment.</p>}
        </TabsContent>
      </Tabs>
    </div>
  )
}
