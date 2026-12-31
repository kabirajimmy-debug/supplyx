"use client"

import Link from "next/link"
import { FileText } from "lucide-react"
import { useAgentReports } from "@/hooks/use-agents"
import { AgentChip, agentName, formatDateTime } from "@/components/agents/agent-ui"
import { Card, CardContent } from "@/components/ui/card"
import { TableSkeleton } from "@/components/table-skeleton"
import { AGENT_REPORT_TYPE_LABELS, type AgentReportType } from "@/lib/ai/agent-registry"
import { NewAssignmentDialog } from "@/components/agents/new-assignment-dialog"

export function ReportsList() {
  const { data, isLoading } = useAgentReports()
  if (isLoading) return <TableSkeleton />

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-muted">
            Every completed assignment produces a structured report (exportable to PDF and Excel). For a daily operational or weekly intelligence report, assign the Reporting Agent.
          </p>
          <NewAssignmentDialog defaultAgentKey="reporting" />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="divide-y divide-border p-0">
          {data?.reports.map((r) => (
            <Link key={r.id} href={`/dashboard/agents/assignments/${r.assignmentId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
              <AgentChip agentKey={r.agentKey} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{r.title}</p>
                <p className="truncate text-xs text-ink-faint">
                  {AGENT_REPORT_TYPE_LABELS[r.reportType as AgentReportType] ?? r.reportType} · {agentName(r.agentKey)} · {formatDateTime(r.createdAt)}
                </p>
              </div>
              <FileText className="size-4 text-ink-faint" />
            </Link>
          ))}
          {data?.reports.length === 0 && <p className="px-4 py-10 text-center text-sm text-ink-muted">No reports yet.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
