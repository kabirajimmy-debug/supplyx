"use client"

import Link from "next/link"
import { useAssignments } from "@/hooks/use-agents"
import { AssignmentStatusBadge, formatDateTime } from "@/components/agents/agent-ui"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function AssignmentsListForAgent({ agentKey }: { agentKey: string }) {
  const { data } = useAssignments({ agentKey })
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Assignment history</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border p-0">
        {data?.assignments.map((a) => (
          <Link key={a.id} href={`/dashboard/agents/assignments/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{a.title}</p>
              <p className="text-xs text-ink-faint">{formatDateTime(a.createdAt)}</p>
            </div>
            <AssignmentStatusBadge status={a.status} />
          </Link>
        ))}
        {data?.assignments.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-muted">No assignments yet.</p>}
      </CardContent>
    </Card>
  )
}
