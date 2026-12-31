"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertTriangle, ArrowRight, CircleAlert, Info, Loader2, Send, Sparkles } from "lucide-react"

import { useAssignments, useCreateAssignment } from "@/hooks/use-agents"
import type { AgentKey } from "@/lib/ai/agent-registry"
import { AgentChip, AssignmentStatusBadge } from "@/components/agents/agent-ui"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export interface AssistInsight {
  id: string
  severity: "critical" | "warning" | "info"
  title: string
  detail: string
  href?: string
}

const SEVERITY = {
  critical: { icon: CircleAlert, className: "text-danger", label: "Critical" },
  warning: { icon: AlertTriangle, className: "text-warning", label: "Warning" },
  info: { icon: Info, className: "text-info", label: "Note" },
} as const

interface Props {
  agentKey: AgentKey
  agentName: string
  description: string
  /** The agent's standing watch list for this module — computed from live records by the page's own API. */
  insights: AssistInsight[]
  emptyInsights: string
  /** One-click questions to hand to the agent. */
  suggestions: string[]
}

/**
 * The agent co-pilot that sits beside a module dashboard: what the agent is
 * flagging right now, a box to hand it a question (which becomes a normal
 * agent assignment, with the full report and audit trail under AI Agents),
 * and its most recent work.
 */
export function AgentAssistPanel({ agentKey, agentName, description, insights, emptyInsights, suggestions }: Props) {
  const [objective, setObjective] = useState("")
  const create = useCreateAssignment()
  const recent = useAssignments({ agentKey })
  const latest = recent.data?.assignments.slice(0, 3) ?? []

  const assign = async (text: string) => {
    const question = text.trim()
    if (question.length < 10) {
      toast.error("Give the agent a little more detail (at least 10 characters).")
      return
    }
    try {
      await create.mutateAsync({ agentKey, collaboratorKeys: [], title: question.length > 80 ? `${question.slice(0, 77)}…` : question, objective: question })
      setObjective("")
      toast.success(`${agentName} is on it — the report will appear below.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't assign the agent")
    }
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <AgentChip agentKey={agentKey} size="md" />
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-1.5 text-base">
              {agentName}
              <Sparkles className="size-3.5 text-violet" />
            </CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">Watching now ({insights.length})</p>
          {insights.length === 0 ? (
            <p className="rounded-lg bg-success-tint px-3 py-2 text-sm text-success">{emptyInsights}</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {insights.map((insight) => {
                const { icon: Icon, className, label } = SEVERITY[insight.severity]
                const body = (
                  <>
                    <Icon className={cn("mt-0.5 size-4 shrink-0", className)} aria-label={label} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">{insight.title}</p>
                      <p className="text-xs text-ink-muted">{insight.detail}</p>
                    </div>
                  </>
                )
                return (
                  <li key={insight.id}>
                    {insight.href ? (
                      <Link href={insight.href} className="flex gap-2.5 rounded-lg border border-border p-2.5 transition-colors hover:bg-muted/50">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex gap-2.5 rounded-lg border border-border p-2.5">{body}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">Ask the agent</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={create.isPending}
                onClick={() => assign(s)}
                className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-left text-xs text-ink-muted transition-colors hover:border-violet/40 hover:text-ink disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <Textarea
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) assign(objective)
              }}
              rows={2}
              placeholder="Describe what you want investigated…"
              aria-label={`Question for the ${agentName}`}
              className="min-h-0 resize-none text-sm"
            />
            <Button size="sm" disabled={create.isPending || objective.trim().length < 10} onClick={() => assign(objective)} aria-label="Assign to agent">
              {create.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </Button>
          </div>
        </div>

        <div className="mt-auto">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Recent work</p>
            <Link href="/dashboard/agents/assignments" className="flex items-center gap-1 text-xs font-medium text-secondary-blue hover:underline">
              All assignments <ArrowRight className="size-3" />
            </Link>
          </div>
          {recent.isError ? (
            <p className="text-xs text-ink-faint">Agent history isn&apos;t available for your role or plan.</p>
          ) : latest.length === 0 ? (
            <p className="text-xs text-ink-faint">{recent.isLoading ? "Loading…" : "Nothing assigned yet — ask a question above."}</p>
          ) : (
            <ul className="space-y-1.5">
              {latest.map((a) => (
                <li key={a.id}>
                  <Link href={`/dashboard/agents/assignments/${a.id}`} className="flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                      {a.summary && <p className="line-clamp-2 text-xs text-ink-muted">{a.summary}</p>}
                    </div>
                    <AssignmentStatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
