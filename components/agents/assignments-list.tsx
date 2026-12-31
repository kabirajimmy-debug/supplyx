"use client"

import { useState } from "react"
import Link from "next/link"
import { useAssignments, type AssignmentStatus } from "@/hooks/use-agents"
import { AgentChip, AssignmentStatusBadge, agentName, formatDateTime } from "@/components/agents/agent-ui"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TableSkeleton } from "@/components/table-skeleton"
import { AGENTS } from "@/lib/ai/agent-registry"

const STATUSES: { value: AssignmentStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "RUNNING", label: "Working" },
  { value: "QUEUED", label: "Queued" },
  { value: "AWAITING_APPROVAL", label: "Awaiting approval" },
  { value: "COMPLETED", label: "Completed" },
  { value: "FAILED", label: "Failed" },
]

export function AssignmentsList() {
  const [status, setStatus] = useState<string>("all")
  const [agentKey, setAgentKey] = useState<string>("all")
  const { data, isLoading } = useAssignments({ status: status === "all" ? undefined : status, agentKey: agentKey === "all" ? undefined : agentKey })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={status} onValueChange={(v) => setStatus(String(v))}>
          <SelectTrigger className="sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={agentKey} onValueChange={(v) => setAgentKey(String(v))}>
          <SelectTrigger className="sm:w-80">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All agents</SelectItem>
            {AGENTS.map((a) => (
              <SelectItem key={a.key} value={a.key}>
                {a.letter}. {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {data?.assignments.map((a) => (
              <Link key={a.id} href={`/dashboard/agents/assignments/${a.id}`} className="flex flex-col gap-2 px-4 py-3 hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <AgentChip agentKey={a.agentKey} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                    <p className="truncate text-xs text-ink-faint">
                      {agentName(a.agentKey)} · by {a.createdBy.name} · {formatDateTime(a.createdAt)}
                    </p>
                    {a.status === "FAILED" && a.error && <p className="truncate text-xs text-danger">{a.error}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-ink-faint">
                  <span>{a._count.steps} steps</span>
                  {a._count.supplierIntelligence > 0 && <span>{a._count.supplierIntelligence} suppliers</span>}
                  {a._count.actionRequests > 0 && <span>{a._count.actionRequests} actions</span>}
                  <AssignmentStatusBadge status={a.status} />
                </div>
              </Link>
            ))}
            {data?.assignments.length === 0 && <p className="px-4 py-10 text-center text-sm text-ink-muted">No assignments match.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
