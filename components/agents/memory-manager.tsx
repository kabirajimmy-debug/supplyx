"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Check, Trash2 } from "lucide-react"

import { useAgentMemory, useCreateMemory, useDeleteMemory, useUpdateMemory, useWorkforce } from "@/hooks/use-agents"
import { agentName } from "@/components/agents/agent-ui"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { TableSkeleton } from "@/components/table-skeleton"
import { AGENTS, type AgentKey } from "@/lib/ai/agent-registry"

const KIND_LABELS = { CONTEXT: "Company context", RULE: "Standing rule", DECISION: "Recorded decision", LESSON: "Agent lesson" } as const

export function MemoryManager() {
  const { data, isLoading } = useAgentMemory()
  const { data: workforce } = useWorkforce()
  const create = useCreateMemory()
  const update = useUpdateMemory()
  const remove = useDeleteMemory()
  const [agentKey, setAgentKey] = useState<string>("all")
  const [kind, setKind] = useState<"CONTEXT" | "RULE" | "DECISION">("RULE")
  const [content, setContent] = useState("")
  const canManage = !!workforce?.canManage

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    try {
      await create.mutateAsync({ agentKey: agentKey === "all" ? null : (agentKey as AgentKey), kind, content: content.trim() })
      setContent("")
      toast.success("Saved — agents will follow it from their next assignment")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save")
    }
  }

  if (isLoading) return <TableSkeleton />

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-3">
        <p className="text-sm text-ink-muted">
          What your agents remember between assignments. Entries written or confirmed by your team guide every run as approved rules. Agent lessons are the agents&apos; own conclusions —
          they&apos;re shown to agents only as unverified hints until someone confirms them.
        </p>
        {data?.memories.map((m) => (
          <Card key={m.id}>
            <CardContent className="flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge label={KIND_LABELS[m.kind]} tone={m.kind === "LESSON" ? "special" : "info"} />
                  <StatusBadge label={m.isVerified ? "Approved" : "Unverified"} tone={m.isVerified ? "success" : "warning"} />
                  <span className="text-xs text-ink-faint">{m.agentKey ? agentName(m.agentKey) : "All agents"}</span>
                </div>
                <p className="whitespace-pre-line text-sm text-ink">{m.content}</p>
                <p className="text-xs text-ink-faint">
                  {new Date(m.createdAt).toLocaleString()}
                  {m.sourceAssignmentId && (
                    <>
                      {" · "}
                      <Link href={`/dashboard/agents/assignments/${m.sourceAssignmentId}`} className="text-brand hover:underline">
                        source assignment
                      </Link>
                    </>
                  )}
                </p>
              </div>
              {canManage && (
                <div className="flex gap-1">
                  {!m.isVerified && (
                    <Button size="icon-sm" variant="ghost" title="Confirm as true" onClick={() => update.mutate({ id: m.id, isVerified: true })}>
                      <Check className="size-4" />
                    </Button>
                  )}
                  <Button size="icon-sm" variant="ghost" title="Delete" onClick={() => remove.mutate(m.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
        {data?.memories.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No memory yet.</p>}
      </div>

      {canManage && (
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Teach your agents</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Applies to</Label>
                <Select value={agentKey} onValueChange={(v) => setAgentKey(String(v))}>
                  <SelectTrigger className="w-full">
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
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RULE">Standing rule / preference</SelectItem>
                    <SelectItem value="CONTEXT">Company context</SelectItem>
                    <SelectItem value="DECISION">Recorded decision</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="memory-content">Content</Label>
                <Textarea
                  id="memory-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  required
                  minLength={3}
                  placeholder="e.g. We only source from ISO 9001 certified manufacturers. Our main port of entry is Mombasa."
                />
              </div>
              <Button type="submit" className="w-full" disabled={create.isPending}>
                Save
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
