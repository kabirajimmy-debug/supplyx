"use client"

import { useState } from "react"
import { useAgentActions, type ActionStatus } from "@/hooks/use-agents"
import { ActionRequestCard } from "@/components/agents/action-request-card"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TableSkeleton } from "@/components/table-skeleton"

export function ApprovalsQueue() {
  const [tab, setTab] = useState<ActionStatus | "all">("PENDING")
  const { data, isLoading } = useAgentActions(tab === "all" ? undefined : tab)

  return (
    <div className="space-y-4">
      <Card className="border-warning/30 bg-warning-tint/40">
        <CardContent className="p-4 text-sm text-warning">
          Agents can only <em>request</em> consequential actions. Nothing here happens until someone with approval rights approves it; approval runs it through the same business
          logic as doing it by hand, and every decision is recorded in the audit log. Agents cannot request purchase orders, payments, contract acceptance or tender awards at all.
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as ActionStatus | "all")}>
        <TabsList>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="EXECUTED">Executed</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="FAILED">Failed</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <TableSkeleton />
      ) : (
        <div className="space-y-3">
          {data?.actions.map((a) => (
            <ActionRequestCard key={a.id} action={a} canManage={data.canManage} showAssignment />
          ))}
          {data?.actions.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">Nothing here.</p>}
        </div>
      )}
    </div>
  )
}
