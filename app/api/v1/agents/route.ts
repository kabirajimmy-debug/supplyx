import { NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { requireAgentSession, canManageAgents } from "@/lib/ai/agent-auth"
import { AGENTS } from "@/lib/ai/agent-registry"
import { describeAgentToolNames } from "@/lib/ai/agent-tools"
import { failStaleRuns } from "@/lib/ai/agent-runtime"
import { aiProviderLabel, isAiConfigured } from "@/lib/ai/client"
import { placesProviders } from "@/lib/places"
import { agentEngine } from "@/lib/ai/agent-engine"

const TIMELINE_DAYS = 14

/**
 * The Command Centre's single live feed: every agent's definition, this
 * org's activation setting, its real tool set, its performance over the
 * last 90 days, what is running right now, the latest activity, pending
 * approvals and the data-source status. One request, and every query in it
 * runs in parallel — the page polls this, so it must stay one database
 * round trip wide.
 */
export const GET = withApiErrors(async () => {
  const { orgId, org, permissions } = await requireAgentSession()
  const db = tenantDb(orgId)

  const since = new Date(Date.now() - 90 * 86_400_000)
  const [, settings, assignments, actions, toolCalls, intelCount, reportCount, activity, pendingActions, suppliersTotal] = await Promise.all([
    failStaleRuns(orgId),
    db.agentSetting.findMany(),
    db.agentAssignment.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, agentKey: true, status: true, createdAt: true, startedAt: true, completedAt: true },
    }),
    db.agentActionRequest.findMany({ where: { createdAt: { gte: since } }, select: { agentKey: true, status: true } }),
    // AgentRunStep has no orgId of its own — it is scoped through its assignment.
    prisma.agentRunStep.groupBy({ by: ["agentKey"], where: { kind: "tool_call", assignment: { orgId, createdAt: { gte: since } } }, _count: { _all: true } }),
    db.supplierIntelligenceRecord.count(),
    db.agentReport.count(),
    prisma.agentRunStep.findMany({
      where: { assignment: { orgId } },
      orderBy: { createdAt: "desc" },
      take: 14,
      select: { id: true, agentKey: true, kind: true, toolName: true, createdAt: true, assignment: { select: { id: true, title: true } } },
    }),
    db.agentActionRequest.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, agentKey: true, actionType: true, title: true, createdAt: true },
    }),
    db.supplier.count(),
  ])

  const enabled = new Map(settings.map((s) => [s.agentKey, s.enabled]))
  const toolCallsByAgent = new Map(toolCalls.map((t) => [t.agentKey, t._count._all]))
  const isActive = (status: string) => status === "QUEUED" || status === "RUNNING"

  const agents = AGENTS.map((agent) => {
    const mine = assignments.filter((a) => a.agentKey === agent.key)
    const done = mine.filter((a) => a.status === "COMPLETED" || a.status === "AWAITING_APPROVAL")
    const durations = done.filter((a) => a.startedAt && a.completedAt).map((a) => a.completedAt!.getTime() - a.startedAt!.getTime())
    const myActions = actions.filter((a) => a.agentKey === agent.key)
    const decided = myActions.filter((a) => a.status !== "PENDING")
    const approved = decided.filter((a) => a.status === "EXECUTED" || a.status === "APPROVED" || a.status === "FAILED")
    const { tools, withheldGroups } = describeAgentToolNames(agent, org)
    const current = mine.find((a) => isActive(a.status))
    const last = mine[0]
    return {
      ...agent,
      enabled: enabled.get(agent.key) ?? true,
      tools,
      withheldGroups,
      current: current ? { id: current.id, title: current.title, status: current.status, startedAt: current.startedAt } : null,
      lastActiveAt: last ? (last.completedAt ?? last.startedAt ?? last.createdAt) : null,
      stats: {
        assignments: mine.length,
        completed: done.length,
        failed: mine.filter((a) => a.status === "FAILED").length,
        active: mine.filter((a) => isActive(a.status)).length,
        avgDurationSeconds: durations.length ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length / 1000) : null,
        toolCalls: toolCallsByAgent.get(agent.key) ?? 0,
        actionsRequested: myActions.length,
        approvalRate: decided.length ? Math.round((approved.length / decided.length) * 100) : null,
      },
    }
  })

  // Assignments created per UTC day, oldest first, zero-filled.
  const today = new Date()
  const timeline = Array.from({ length: TIMELINE_DAYS }, (_, i) => {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (TIMELINE_DAYS - 1 - i))).toISOString().slice(0, 10)
    const ofDay = assignments.filter((a) => a.createdAt.toISOString().slice(0, 10) === day)
    return { date: day, assignments: ofDay.length, failed: ofDay.filter((a) => a.status === "FAILED").length }
  })

  const places = placesProviders()

  return NextResponse.json({
    agents,
    overview: {
      activeAssignments: assignments.filter((a) => isActive(a.status)).length,
      awaitingApproval: actions.filter((a) => a.status === "PENDING").length,
      completed90d: assignments.filter((a) => a.status === "COMPLETED").length,
      failed90d: assignments.filter((a) => a.status === "FAILED").length,
      reports: reportCount,
      discoveredSuppliers: intelCount,
      ownSuppliers: suppliersTotal,
    },
    live: {
      running: assignments.filter((a) => isActive(a.status)).map((a) => ({ id: a.id, title: a.title, agentKey: a.agentKey, status: a.status, startedAt: a.startedAt, createdAt: a.createdAt })),
      recent: assignments.slice(0, 6),
      activity,
      pendingActions,
      timeline,
    },
    sources: {
      googlePlaces: places.google,
      geoapify: places.geoapify,
      activePlacesProvider: places.active,
      ai: isAiConfigured(),
      aiProvider: aiProviderLabel(),
      engine: agentEngine(),
    },
    serverTime: new Date().toISOString(),
    canManage: canManageAgents(permissions),
    // Agents run on the built-in data engine, so they never depend on an AI key being present.
    aiConfigured: true,
  })
})
