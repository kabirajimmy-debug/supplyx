"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Check, X } from "lucide-react"

import { useDecideAction, type AgentActionRequest } from "@/hooks/use-agents"
import { ActionStatusBadge, AgentChip, actionTypeLabel, agentName, formatDateTime } from "@/components/agents/agent-ui"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

/** Renders the stored payload as readable key facts, so an approver sees exactly what will be written. */
function PayloadSummary({ action }: { action: AgentActionRequest }) {
  const p = action.payload as Record<string, unknown>
  const lines = Array.isArray(p.lines) ? (p.lines as Record<string, unknown>[]) : null
  const scalars = Object.entries(p).filter(([, v]) => v != null && v !== "" && typeof v !== "object")
  return (
    <div className="space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
      {scalars.length > 0 && (
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {scalars.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="text-ink-faint">{k}</dt>
              <dd className="font-medium text-ink">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {Array.isArray(p.supplierIds) && <p className="text-ink-muted">Invites {(p.supplierIds as string[]).length} supplier(s)</p>}
      {lines && (
        <table className="w-full text-left">
          <thead>
            <tr className="text-ink-faint">
              <th className="py-1 font-medium">Line</th>
              <th className="py-1 font-medium">Qty</th>
              <th className="py-1 font-medium">UoM</th>
              <th className="py-1 font-medium">Target price</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="text-ink">
                <td className="py-0.5">{String(l.description ?? "")}</td>
                <td className="py-0.5">{String(l.qty ?? "")}</td>
                <td className="py-0.5">{String(l.uom ?? "")}</td>
                <td className="py-0.5">{l.targetPrice != null ? String(l.targetPrice) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export function ActionRequestCard({ action, canManage, showAssignment = false }: { action: AgentActionRequest; canManage: boolean; showAssignment?: boolean }) {
  const decide = useDecideAction()
  const [note, setNote] = useState("")

  async function handle(decision: "approve" | "reject") {
    try {
      const result = await decide.mutateAsync({ id: action.id, decision, note: note.trim() || undefined })
      if (result.status === "EXECUTED") toast.success("Approved and executed")
      else if (result.status === "FAILED") toast.error(`Approved, but execution failed: ${result.executionError}`)
      else toast.success("Rejected — nothing was executed")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record the decision")
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <AgentChip agentKey={action.agentKey} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink">{action.title}</p>
            <p className="text-xs text-ink-faint">
              {actionTypeLabel(action.actionType)} · requested by {agentName(action.agentKey)} · {formatDateTime(action.createdAt)}
            </p>
            {showAssignment && action.assignment && (
              <Link href={`/dashboard/agents/assignments/${action.assignment.id}`} className="text-xs text-brand hover:underline">
                From: {action.assignment.title}
              </Link>
            )}
          </div>
          <ActionStatusBadge status={action.status} />
        </div>

        {action.rationale && <p className="text-sm text-ink-muted">{action.rationale}</p>}
        <PayloadSummary action={action} />

        {action.status === "PENDING" &&
          (canManage ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Decision note (optional)" className="sm:flex-1" />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => handle("reject")}>
                  <X className="size-4" /> Reject
                </Button>
                <Button size="sm" disabled={decide.isPending} onClick={() => handle("approve")}>
                  <Check className="size-4" /> Approve &amp; execute
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-faint">Waiting for an Org Admin (or a role with &quot;AI Advisor: manage&quot;) to decide.</p>
          ))}

        {action.status !== "PENDING" && (
          <p className="text-xs text-ink-faint">
            {action.decidedBy ? `Decided by ${action.decidedBy.name}` : "Decided"} · {formatDateTime(action.decidedAt)}
            {action.decisionNote ? ` · “${action.decisionNote}”` : ""}
            {action.executionError ? ` · Error: ${action.executionError}` : ""}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
