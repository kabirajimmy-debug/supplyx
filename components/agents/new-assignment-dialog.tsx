"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Sparkles } from "lucide-react"

import { useCreateAssignment } from "@/hooks/use-agents"
import { AGENTS, AGENTS_BY_KEY, AGENT_REPORT_TYPES, AGENT_REPORT_TYPE_LABELS, type AgentKey, type AgentReportType } from "@/lib/ai/agent-registry"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

type LeadKey = AgentKey | "auto"

export function NewAssignmentDialog({
  defaultAgentKey = "auto",
  disabledAgentKeys = [],
  trigger,
}: {
  defaultAgentKey?: LeadKey
  disabledAgentKeys?: string[]
  trigger?: React.ReactElement
}) {
  const router = useRouter()
  const create = useCreateAssignment()
  const [open, setOpen] = useState(false)
  const [agentKey, setAgentKey] = useState<LeadKey>(defaultAgentKey)
  const [collaborators, setCollaborators] = useState<AgentKey[]>([])
  const [title, setTitle] = useState("")
  const [objective, setObjective] = useState("")
  const [constraints, setConstraints] = useState("")
  const [reportType, setReportType] = useState<AgentReportType | "">("")

  const lead = agentKey === "auto" ? null : AGENTS_BY_KEY[agentKey]
  const available = AGENTS.filter((a) => !disabledAgentKeys.includes(a.key))

  function reset() {
    setAgentKey(defaultAgentKey)
    setCollaborators([])
    setTitle("")
    setObjective("")
    setConstraints("")
    setReportType("")
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const assignment = await create.mutateAsync({
        agentKey,
        collaboratorKeys: collaborators.filter((k) => k !== agentKey),
        title: title.trim(),
        objective: objective.trim(),
        constraints: constraints.trim() || undefined,
        reportType: reportType || undefined,
      })
      toast.success("Assignment started — the agent is working on it")
      setOpen(false)
      reset()
      router.push(`/dashboard/agents/assignments/${assignment.id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't start the assignment")
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setAgentKey(defaultAgentKey) }}>
      <DialogTrigger render={trigger ?? <Button />}>
        <Plus className="size-4" /> {trigger ? "Assign task" : "New assignment"}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <h2 className="text-lg font-semibold text-ink">Assign work to an agent</h2>
            <p className="text-sm text-ink-muted">The agent investigates using your SupplyX data (and cited web research where it has it), then delivers a report. Anything consequential waits for your approval.</p>
          </div>

          <div className="space-y-1.5">
            <Label>Lead agent</Label>
            <Select value={agentKey} onValueChange={(v) => setAgentKey(v as LeadKey)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Orchestrator — pick the best agent automatically</SelectItem>
                {available.map((a) => (
                  <SelectItem key={a.key} value={a.key}>
                    {a.letter}. {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-ink-faint">{lead ? lead.description : "The orchestrator picks a lead agent and lets it consult any other agent on the team."}</p>
          </div>

          {agentKey !== "auto" && (
            <div className="space-y-1.5">
              <Label>Team — agents the lead may consult (optional)</Label>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {available
                  .filter((a) => a.key !== agentKey)
                  .map((a) => (
                    <label key={a.key} className="flex items-center gap-2 text-sm text-ink">
                      <Checkbox
                        checked={collaborators.includes(a.key)}
                        onCheckedChange={(c) => setCollaborators((prev) => (c ? [...prev, a.key] : prev.filter((k) => k !== a.key)))}
                      />
                      {a.letter}. {a.name.replace(/ Agent$/, "")}
                    </label>
                  ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="assignment-title">Title</Label>
            <Input id="assignment-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Source industrial electric motors from China" required minLength={3} />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="assignment-objective">Objective</Label>
              {lead && (
                <button
                  type="button"
                  className="flex items-center gap-1 text-xs text-brand hover:underline"
                  onClick={() => {
                    setObjective(lead.exampleAssignment)
                    if (!title) setTitle(lead.exampleAssignment.split(/[,.]/)[0].slice(0, 80))
                  }}
                >
                  <Sparkles className="size-3" /> Use example
                </button>
              )}
            </div>
            <Textarea id="assignment-objective" value={objective} onChange={(e) => setObjective(e.target.value)} rows={4} required minLength={10} placeholder="What should the agent find out, decide or prepare?" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assignment-constraints">Constraints (optional)</Label>
            <Textarea id="assignment-constraints" value={constraints} onChange={(e) => setConstraints(e.target.value)} rows={2} placeholder="e.g. ISO 9001 certified only, MOQ under 500 units, budget USD 50,000" />
          </div>

          <div className="space-y-1.5">
            <Label>Report type</Label>
            <Select value={reportType || "default"} onValueChange={(v) => setReportType(v === "default" ? "" : (v as AgentReportType))}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Agent&apos;s default{lead ? ` (${AGENT_REPORT_TYPE_LABELS[lead.defaultReportType]})` : ""}</SelectItem>
                {AGENT_REPORT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {AGENT_REPORT_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Starting…" : "Start assignment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
