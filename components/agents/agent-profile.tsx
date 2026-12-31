"use client"

import { CheckCircle2, MinusCircle, Wrench } from "lucide-react"
import { useWorkforce } from "@/hooks/use-agents"
import { AgentChip, formatDuration } from "@/components/agents/agent-ui"
import { AssignmentsListForAgent } from "@/components/agents/assignments-for-agent"
import { NewAssignmentDialog } from "@/components/agents/new-assignment-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TableSkeleton } from "@/components/table-skeleton"
import { AGENT_REPORT_TYPE_LABELS } from "@/lib/ai/agent-registry"

export function AgentProfile({ agentKey }: { agentKey: string }) {
  const { data, isLoading } = useWorkforce()
  if (isLoading || !data) return <TableSkeleton />
  const agent = data.agents.find((a) => a.key === agentKey)
  if (!agent) return <p className="text-sm text-ink-muted">Agent not found.</p>

  const stats: [string, string | number][] = [
    ["Assignments (90d)", agent.stats.assignments],
    ["Completed", agent.stats.completed],
    ["Failed", agent.stats.failed],
    ["Avg duration", formatDuration(agent.stats.avgDurationSeconds)],
    ["Tool calls", agent.stats.toolCalls],
    ["Actions requested", agent.stats.actionsRequested],
    ["Approval rate", agent.stats.approvalRate == null ? "—" : `${agent.stats.approvalRate}%`],
  ]

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-start">
          <AgentChip agentKey={agent.key} size="lg" />
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-ink">{agent.name}</h2>
              <StatusBadge label={agent.enabled ? "Active" : "Inactive"} tone={agent.enabled ? "success" : "faint"} />
            </div>
            <p className="text-sm text-ink-muted">{agent.description}</p>
            <p className="text-xs text-ink-faint">Default report: {AGENT_REPORT_TYPE_LABELS[agent.defaultReportType]}</p>
          </div>
          {agent.enabled && agent.tools.length > 0 && <NewAssignmentDialog defaultAgentKey={agent.key} />}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {stats.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-3">
              <p className="text-lg font-bold text-ink">{value}</p>
              <p className="text-xs text-ink-muted">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Capabilities</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {agent.capabilities.map((c) => (
              <p key={c} className="flex gap-2 text-ink">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {c}
              </p>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Honest limitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {agent.limitations.map((c) => (
              <p key={c} className="flex gap-2 text-ink-muted">
                <MinusCircle className="mt-0.5 size-4 shrink-0 text-warning" /> {c}
              </p>
            ))}
            {agent.withheldGroups.length > 0 && <p className="text-xs text-warning">Not on your plan: {agent.withheldGroups.join(", ")}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Registered tools ({agent.tools.length})</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {agent.tools.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-ink-muted">
                <Wrench className="size-3" /> {t}
              </span>
            ))}
          </CardContent>
        </Card>
      </div>

      <AssignmentsListForAgent agentKey={agent.key} />
    </div>
  )
}
