"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { AGENTS_BY_KEY, isAgentKey } from "@/lib/ai/agent-registry"
import { isAgentActionType, AGENT_ACTION_LABELS } from "@/lib/ai/agent-actions-labels"
import { cn } from "@/lib/utils"
import type { ActionStatus, AssignmentStatus, IntelVerification } from "@/hooks/use-agents"

const ASSIGNMENT_TONES: Record<AssignmentStatus, { label: string; tone: StatusTone }> = {
  QUEUED: { label: "Queued", tone: "faint" },
  RUNNING: { label: "Working…", tone: "info" },
  AWAITING_APPROVAL: { label: "Awaiting approval", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
}

const ACTION_TONES: Record<ActionStatus, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending approval", tone: "warning" },
  APPROVED: { label: "Approved", tone: "info" },
  REJECTED: { label: "Rejected", tone: "faint" },
  EXECUTED: { label: "Executed", tone: "success" },
  FAILED: { label: "Execution failed", tone: "danger" },
}

export const VERIFICATION_TONES: Record<IntelVerification, { label: string; tone: StatusTone }> = {
  UNVERIFIED: { label: "Unverified — sourced", tone: "warning" },
  VERIFIED: { label: "Verified by your team", tone: "success" },
  REJECTED: { label: "Ruled out", tone: "faint" },
}

export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  const s = ASSIGNMENT_TONES[status]
  return <StatusBadge label={s.label} tone={s.tone} />
}

export function ActionStatusBadge({ status }: { status: ActionStatus }) {
  const s = ACTION_TONES[status]
  return <StatusBadge label={s.label} tone={s.tone} />
}

export function actionTypeLabel(type: string) {
  return isAgentActionType(type) ? AGENT_ACTION_LABELS[type] : type
}

export function agentName(key: string) {
  if (key === "auto") return "Orchestrator (auto-assign)"
  return isAgentKey(key) ? AGENTS_BY_KEY[key].name : key
}

export function AgentChip({ agentKey, size = "md" }: { agentKey: string; size?: "sm" | "md" | "lg" }) {
  const agent = isAgentKey(agentKey) ? AGENTS_BY_KEY[agentKey] : null
  const dims = size === "lg" ? "size-12 text-lg" : size === "sm" ? "size-6 text-[10px]" : "size-9 text-sm"
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-xl bg-muted font-bold", dims, agent?.color ?? "text-ink-muted")} aria-hidden>
      {agent?.letter ?? "AI"}
    </span>
  )
}

export function formatDuration(seconds: number | null) {
  if (seconds == null) return "—"
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  return m < 60 ? `${m}m ${seconds % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`
}

export function formatDateTime(value: string | null) {
  return value ? new Date(value).toLocaleString() : "—"
}

const TABS = [
  { label: "Command Centre", href: "/dashboard/agents", exact: true },
  { label: "Assignments", href: "/dashboard/agents/assignments" },
  { label: "Approvals", href: "/dashboard/agents/approvals" },
  { label: "Reports", href: "/dashboard/agents/reports" },
  { label: "Global Sourcing Map", href: "/dashboard/agents/sourcing-map" },
  { label: "Memory", href: "/dashboard/agents/memory" },
]

export function AgentsSubnav() {
  const pathname = usePathname()
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-border bg-card px-4 md:px-6" aria-label="Agent Command Centre">
      {TABS.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "border-brand text-ink" : "border-transparent text-ink-muted hover:text-ink"
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
