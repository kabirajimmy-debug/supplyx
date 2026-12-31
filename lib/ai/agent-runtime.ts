import { generateText, Output, stepCountIs, tool, type LanguageModel, type ToolSet } from "ai"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { aiKeyName, getAiModel } from "@/lib/ai/client"
import { enrichReportWithAi } from "@/lib/ai/agent-analyst"
import { logAiSuggestion } from "@/lib/ai/log"
import { AGENTS, AGENTS_BY_KEY, isAgentKey, type AgentDefinition, type AgentKey } from "@/lib/ai/agent-registry"
import { buildAgentTools, type AgentToolContext } from "@/lib/ai/agent-tools"
import { agentReportContentSchema, type AgentReportContent } from "@/lib/ai/agent-report"
import { AGENT_ACTION_LABELS, isAgentActionType } from "@/lib/ai/agent-actions"
import { agentEngine, runDataInvestigation } from "@/lib/ai/agent-engine"

const LEAD_MAX_STEPS = 20
const CONSULT_MAX_STEPS = 8
const MAX_STORED_JSON_CHARS = 12_000
export const STALE_RUN_MINUTES = 20

/** Tool payloads can be large (web search results carry encrypted page content) — keep the audit trail readable and bounded. */
function boundedJson(value: unknown): object | null {
  if (value === undefined) return null
  let json: string
  try {
    json = JSON.stringify(value, (key, v) => (key === "encryptedContent" || key === "encryptedIndex" ? undefined : v))
  } catch {
    return { unserializable: true }
  }
  if (json === undefined) return null
  if (json.length <= MAX_STORED_JSON_CHARS) return JSON.parse(json)
  return { truncated: true, preview: json.slice(0, MAX_STORED_JSON_CHARS) }
}

function normalizeUrl(raw: string) {
  try {
    const u = new URL(raw)
    return { host: u.hostname.replace(/^www\./, ""), full: `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}` }
  } catch {
    return null
  }
}

interface StepLike {
  text?: string
  toolCalls?: { toolName: string; input?: unknown; toolCallId: string }[]
  toolResults?: { toolName: string; output?: unknown; toolCallId: string }[]
  sources?: { sourceType?: string; url?: string; title?: string }[]
}

class RunRecorder {
  private index = 0
  readonly retrieved = new Map<string, { url: string; title: string | null }>()

  constructor(private assignmentId: string) {}

  async record(agentKey: string, kind: "tool_call" | "text" | "error", toolName: string | null, input?: unknown, output?: unknown) {
    await prisma.agentRunStep.create({
      data: { assignmentId: this.assignmentId, stepIndex: this.index++, agentKey, kind, toolName, input: boundedJson(input) ?? undefined, output: boundedJson(output) ?? undefined },
    })
  }

  noteUrl(url: string | undefined, title?: string | null) {
    if (!url || this.retrieved.has(url)) return
    this.retrieved.set(url, { url, title: title ?? null })
  }

  async recordStep(agentKey: string, step: StepLike) {
    for (const s of step.sources ?? []) if (s.sourceType === "url") this.noteUrl(s.url, s.title)
    for (const call of step.toolCalls ?? []) {
      const result = step.toolResults?.find((r) => r.toolCallId === call.toolCallId)
      if (call.toolName === "web_search") {
        // Anthropic returns the result list itself; the Gemini-backed tool returns { answer, results }.
        const out = result?.output as { results?: unknown } | unknown[] | undefined
        const results = Array.isArray(out) ? out : Array.isArray(out?.results) ? out.results : []
        for (const r of results as { url?: string; title?: string }[]) {
          this.noteUrl(r.url, r.title)
          // Google grounding links are redirects titled with the real site's domain — note that too so host matching works.
          if (r.title && /^[\w-]+(\.[\w-]+)+$/.test(r.title)) this.noteUrl(`https://${r.title}`, r.title)
        }
      }
      if (call.toolName === "searchBusinessDirectory") {
        // Map listings count as retrieved sources for the anti-fabrication cross-check, same as web search results.
        const places = (result?.output as { places?: { sourceUrl?: string; website?: string | null; name?: string }[] } | undefined)?.places
        for (const p of places ?? []) {
          this.noteUrl(p.sourceUrl, p.name)
          this.noteUrl(p.website ?? undefined, p.name)
        }
      }
      await this.record(agentKey, "tool_call", call.toolName, call.input, result?.output)
    }
    if (step.text?.trim()) await this.record(agentKey, "text", null, undefined, { text: step.text })
  }

  /** True when a cited URL is one of the pages web search actually returned this run (same host + path, or failing that the same host). */
  wasRetrieved(url: string) {
    const target = normalizeUrl(url)
    if (!target) return false
    const known = [...this.retrieved.keys()].map(normalizeUrl).filter((u): u is NonNullable<typeof u> => !!u)
    return known.some((k) => k.full === target.full) || known.some((k) => k.host === target.host)
  }
}

async function loadMemory(orgId: string, agentKey: AgentKey) {
  const memories = await tenantDb(orgId).agentMemory.findMany({
    where: { OR: [{ agentKey }, { agentKey: null }] },
    orderBy: { createdAt: "desc" },
    take: 40,
  })
  const verified = memories.filter((m) => m.isVerified)
  const unverified = memories.filter((m) => !m.isVerified).slice(0, 10)
  const fmt = (m: (typeof memories)[number]) => `- [${m.kind}] ${m.content}`
  return [
    verified.length ? `Company context and approved rules (written or confirmed by people in this org — follow these):\n${verified.map(fmt).join("\n")}` : "",
    unverified.length ? `Notes from earlier agent assignments (UNVERIFIED agent conclusions — useful hints only, never cite as fact):\n${unverified.map(fmt).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
}

function systemPrompt(agent: AgentDefinition, orgName: string, extra: { withheld: string[]; memory: string; consultable: AgentDefinition[]; isSubAgent: boolean }) {
  const today = new Date().toISOString().slice(0, 10)
  return `You are the ${agent.name} — a specialised digital employee in the SupplyX AI Agent Workforce, working for ${orgName}. Today is ${today}.
Role: ${agent.role}. ${agent.description}

Work cycle: understand the objective and constraints; retrieve this organization's own data with your tools; research external information where you have web_search; analyse; submit any consequential action for human approval with a request* tool; then write up your findings.

Non-negotiable rules:
- Never fabricate. Every number, supplier, price, MOQ, certification, location or contact must come from a tool result or a web page you actually retrieved. If you could not find something, say "not found" and list it as missing information.
- Clearly separate (a) this organization's own SupplyX data, (b) claims from cited public web sources (with URLs) — these are NOT verified, and (c) your own estimates, which you must label as estimates.
- You can only see this organization's data. Never claim access to other organizations' private data.
- request* tools only submit an action for approval. Say "submitted for approval", never that it was done. You cannot issue purchase orders, make payments, accept contracts or award tenders.
- Your known limitations: ${agent.limitations.join("; ")}.
${extra.withheld.length ? `- These capabilities are not included in this organization's plan and are unavailable: ${extra.withheld.join(", ")}.\n` : ""}${
    extra.consultable.length && !extra.isSubAgent
      ? `\nYour team: you can delegate a focused sub-task to a colleague with consultAgent: ${extra.consultable.map((a) => `${a.key} (${a.name} — ${a.role})`).join("; ")}.\n`
      : ""
  }${extra.memory ? `\n${extra.memory}\n` : ""}
When you are done, write a thorough findings write-up: what you found with the evidence for each finding (tool data or URLs), a comparison where you compared options, risks and missing information, recommendations with reasons, and any actions you submitted for approval.`
}

async function resolveAutoAgent(objective: string, model: LanguageModel): Promise<AgentKey> {
  const { output } = await generateText({
    model,
    output: Output.choice({ options: [...AGENTS.map((a) => a.key)] }),
    prompt: `Pick the single best lead agent for this supply-chain assignment.\n\n${AGENTS.map((a) => `${a.key}: ${a.role} — ${a.description}`).join("\n")}\n\nAssignment: ${objective}`,
  })
  return isAgentKey(output) ? output : "reporting"
}

async function markFailed(assignmentId: string, message: string) {
  await prisma.agentAssignment.update({ where: { id: assignmentId }, data: { status: "FAILED", error: message, completedAt: new Date() } })
}

function describeError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (/x-api-key|authentication_error|401|API key not valid|API_KEY_INVALID/i.test(message)) return `The AI provider rejected SupplyX's API key (${aiKeyName()}) — an administrator needs to update it.`
  if (/quota|rate limit|RESOURCE_EXHAUSTED|429/i.test(message)) return "The AI provider's usage limit was reached — try again in a minute, or raise the limit on the provider account."
  if (/web_search|web search/i.test(message) && /not enabled|disabled|permission/i.test(message)) return "Web search isn't enabled for this AI provider account — enable it in the provider's console."
  return message.slice(0, 500)
}

/** Shared by both engines: stores the report, closes the assignment, and notifies the person who assigned it. */
async function finishAssignment(assignment: { id: string; orgId: string; title: string; reportType: string; createdById: string }, lead: AgentDefinition, content: AgentReportContent) {
  const { id: assignmentId, orgId } = assignment
  const db = tenantDb(orgId)
  const pending = await db.agentActionRequest.count({ where: { assignmentId, status: "PENDING" } })

  await prisma.agentReport.create({
    data: { orgId, assignmentId, agentKey: lead.key, reportType: assignment.reportType, title: assignment.title, content: content as object },
  })
  await prisma.agentAssignment.update({
    where: { id: assignmentId },
    data: { agentKey: lead.key, status: pending > 0 ? "AWAITING_APPROVAL" : "COMPLETED", summary: content.executiveSummary, completedAt: new Date() },
  })
  await Promise.all([
    db.agentMemory.create({
      data: { orgId, agentKey: lead.key, kind: "LESSON", isVerified: false, sourceAssignmentId: assignmentId, content: `${assignment.title}: ${content.executiveSummary}`.slice(0, 1200) },
    }),
    db.notification.create({
      data: {
        orgId,
        userId: assignment.createdById,
        type: `agent_assignment:${assignmentId}`,
        message: pending > 0 ? `${lead.name} finished "${assignment.title}" — ${pending} action(s) await your approval` : `${lead.name} finished "${assignment.title}" — report ready`,
      },
    }),
    logAiSuggestion({ orgId, userId: assignment.createdById, type: "agent_assignment", entityType: "AgentAssignment", entityId: assignmentId }),
  ])
}

/**
 * Runs the assignment on the built-in data engine (lib/ai/agent-engine.ts) — no language model, no API key.
 * With `analyse` (the hybrid engine) the AI model then researches the web and writes the analysis; if that
 * step fails for any reason the data-only report is delivered, so the assignment never fails on the provider.
 */
async function runOnDataEngine(
  assignment: Parameters<typeof finishAssignment>[0] & { objective: string; constraints: string | null; agentKey: string; collaboratorKeys: string[] },
  recorder: RunRecorder,
  analyse = false
) {
  const { orgId, id: assignmentId } = assignment
  const db = tenantDb(orgId)
  const [org, settings] = await Promise.all([prisma.organization.findUniqueOrThrow({ where: { id: orgId }, include: { subscriptionPlan: true } }), db.agentSetting.findMany()])
  const { leadKey, content } = await runDataInvestigation({
    assignment,
    org,
    ctx: { orgId, org, db, assignmentId, requestedById: assignment.createdById, discovery: { orgId, assignmentId, touchedIntelIds: new Set<string>() } },
    disabled: new Set(settings.filter((s) => !s.enabled).map((s) => s.agentKey)),
    record: (agentKey, kind, toolName, input, output) => recorder.record(agentKey, kind, toolName, input, output),
  })
  let report = content
  if (analyse) {
    try {
      report = await enrichReportWithAi({
        title: assignment.title,
        objective: assignment.objective,
        constraints: assignment.constraints,
        orgName: org.name,
        orgCountry: org.country ?? null,
        content,
        record: (kind, toolName, input, output) => recorder.record(leadKey, kind, toolName, input, output),
      })
    } catch (error) {
      console.error(`AI analysis for assignment ${assignmentId} failed:`, error)
      await recorder.record(leadKey, "text", null, undefined, { text: `The AI analysis step was unavailable (${describeError(error)}) — this report is built from your data only.` })
    }
  }
  await finishAssignment(assignment, AGENTS_BY_KEY[leadKey], report)
}

/**
 * Runs one assignment end-to-end. The built-in data engine (no LLM) does
 * the investigation; on the hybrid engine the AI model then adds web
 * research and analysis. The full LLM agent below only runs when
 * AGENT_ENGINE=ai is set — and if the provider fails mid-run, the assignment
 * falls back to the data engine instead of failing. Safe to call from `after()`: the
 * QUEUED→RUNNING claim is a conditional updateMany, so a duplicate trigger
 * is a no-op; every failure is caught and recorded on the assignment.
 * `model` is injectable for tests (scripts/test-agent-runtime.ts).
 */
export async function runAssignment(assignmentId: string, options: { model?: LanguageModel } = {}) {
  const claimed = await prisma.agentAssignment.updateMany({ where: { id: assignmentId, status: "QUEUED" }, data: { status: "RUNNING", startedAt: new Date() } })
  if (claimed.count === 0) return

  const assignment = await prisma.agentAssignment.findUniqueOrThrow({ where: { id: assignmentId } })
  const { orgId } = assignment
  const recorder = new RunRecorder(assignmentId)

  try {
    const engine = agentEngine()
    if (!options.model && engine !== "ai") {
      await runOnDataEngine(assignment, recorder, engine === "hybrid")
      return
    }
    const model = options.model ?? getAiModel("chat")
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId }, include: { subscriptionPlan: true } })
    const db = tenantDb(orgId)

    let leadKey = assignment.agentKey
    const wasAuto = leadKey === "auto"
    if (wasAuto) {
      leadKey = await resolveAutoAgent(assignment.objective, model)
      await prisma.agentAssignment.update({ where: { id: assignmentId }, data: { agentKey: leadKey } })
      await recorder.record(leadKey, "text", null, undefined, { text: `Orchestrator assigned this to the ${AGENTS_BY_KEY[leadKey as AgentKey].name}.` })
    }
    if (!isAgentKey(leadKey)) throw new Error(`Unknown agent "${leadKey}"`)
    const lead = AGENTS_BY_KEY[leadKey]

    const settings = await db.agentSetting.findMany()
    const disabled = new Set(settings.filter((s) => !s.enabled).map((s) => s.agentKey))
    if (disabled.has(lead.key)) throw new Error(`The ${lead.name} is deactivated for this organization.`)

    // No explicit team: the orchestrator (auto) and the Reporting Agent may consult everyone; a specialist works alone.
    const teamKeys = assignment.collaboratorKeys.length ? assignment.collaboratorKeys : wasAuto || lead.key === "reporting" ? AGENTS.map((a) => a.key) : []
    const consultable = teamKeys.filter(isAgentKey).filter((k) => k !== lead.key && !disabled.has(k)).map((k) => AGENTS_BY_KEY[k])

    const discovery = { orgId, assignmentId, touchedIntelIds: new Set<string>() }
    const baseCtx: AgentToolContext = { orgId, org, db, assignmentId, requestedById: assignment.createdById, discovery }

    const leadBuild = buildAgentTools(lead, baseCtx)
    const memory = await loadMemory(orgId, lead.key)

    const consultTools: ToolSet = consultable.length
      ? {
          consultAgent: tool({
            description: "Delegates a focused sub-task to a colleague agent on your team and returns its findings. Give it a specific, self-contained task.",
            inputSchema: z.object({ agentKey: z.enum(consultable.map((a) => a.key) as [AgentKey, ...AgentKey[]]), task: z.string().min(10) }),
            execute: async ({ agentKey, task }) => {
              const sub = AGENTS_BY_KEY[agentKey]
              const subBuild = buildAgentTools(sub, baseCtx)
              await recorder.record(sub.key, "text", null, { delegatedBy: lead.key }, { text: `Consulted by the ${lead.name}: ${task}` })
              const subResult = await generateText({
                model,
                system: systemPrompt(sub, org.name, { withheld: subBuild.withheldGroups, memory: await loadMemory(orgId, sub.key), consultable: [], isSubAgent: true }),
                prompt: `Your colleague, the ${lead.name}, needs this from you as part of the assignment "${assignment.title}":\n\n${task}`,
                tools: subBuild.tools,
                stopWhen: stepCountIs(CONSULT_MAX_STEPS),
                onStepFinish: (step) => recorder.recordStep(sub.key, step as unknown as StepLike),
              })
              return { agent: sub.name, findings: subResult.text }
            },
          }),
        }
      : {}

    const investigation = await generateText({
      model,
      system: systemPrompt(lead, org.name, { withheld: leadBuild.withheldGroups, memory, consultable, isSubAgent: false }),
      prompt: `Assignment: ${assignment.title}\n\nObjective:\n${assignment.objective}${assignment.constraints ? `\n\nConstraints:\n${assignment.constraints}` : ""}`,
      tools: { ...leadBuild.tools, ...consultTools },
      stopWhen: stepCountIs(LEAD_MAX_STEPS),
      onStepFinish: (step) => recorder.recordStep(lead.key, step as unknown as StepLike),
    })

    // Anti-fabrication cross-check: a discovered supplier must cite at least one page web search actually returned this run.
    for (const intelId of discovery.touchedIntelIds) {
      const record = await db.supplierIntelligenceRecord.findFirst({ where: { id: intelId } })
      if (!record) continue
      if (!record.sourceUrls.some((u) => recorder.wasRetrieved(u))) {
        const flag = "Cited sources were not among the pages retrieved during research — treat with extra caution and verify independently"
        if (!record.missingInformation.includes(flag)) {
          await db.supplierIntelligenceRecord.update({ where: { id: intelId }, data: { missingInformation: [...record.missingInformation, flag] } })
        }
      }
    }

    const actions = await db.agentActionRequest.findMany({ where: { assignmentId }, select: { actionType: true, title: true, status: true } })
    const intel = discovery.touchedIntelIds.size
      ? await db.supplierIntelligenceRecord.findMany({ where: { id: { in: [...discovery.touchedIntelIds] } }, select: { name: true, country: true } })
      : []

    const reportResult = await generateText({
      model,
      output: Output.object({ schema: agentReportContentSchema, name: "agent_report" }),
      system:
        "You turn an agent's investigation write-up into a structured management report. Use ONLY facts present in the write-up and the lists provided. " +
        "Do not add suppliers, numbers or sources that aren't there. Keep each finding's evidenceStatus honest: internal_data for the org's own SupplyX data, " +
        "cited_source for claims from web pages, estimated for the agent's own estimates, requires_verification for anything uncertain.",
      prompt: [
        `Assignment: ${assignment.title}`,
        `Objective: ${assignment.objective}`,
        `Report type: ${assignment.reportType}`,
        `Investigation write-up by the ${lead.name}:\n${investigation.text || "(the agent produced no write-up)"}`,
        `Web pages retrieved during research:\n${[...recorder.retrieved.values()].map((r) => `- ${r.title ?? r.url}: ${r.url}`).join("\n") || "(none)"}`,
        `Supplier Intelligence records saved: ${intel.map((i) => `${i.name} (${i.country})`).join(", ") || "(none)"}`,
        `Actions submitted for human approval (list these under nextSteps, not actionsTaken): ${actions.map((a) => `${a.title} [${isAgentActionType(a.actionType) ? AGENT_ACTION_LABELS[a.actionType] : a.actionType}]`).join("; ") || "(none)"}`,
      ].join("\n\n"),
    })
    const content: AgentReportContent = reportResult.output

    await finishAssignment(assignment, lead, content)
  } catch (error) {
    const message = describeError(error)
    console.error(`Agent assignment ${assignmentId} failed:`, error)
    // The AI provider being unavailable (bad key, no credit, outage) must not fail the work — redo it on the data engine.
    if (!options.model && agentEngine() === "ai" && !(await prisma.agentReport.findUnique({ where: { assignmentId }, select: { id: true } }))) {
      try {
        await recorder.record(assignment.agentKey, "text", null, undefined, { text: `The AI provider was unavailable (${message}) — continuing on the built-in data engine.` })
        await runOnDataEngine({ ...assignment, agentKey: assignment.agentKey }, recorder)
        return
      } catch (fallbackError) {
        console.error(`Data-engine fallback for ${assignmentId} failed:`, fallbackError)
      }
    }
    await recorder.record(assignment.agentKey, "error", null, undefined, { message }).catch(() => {})
    await markFailed(assignmentId, message)
  }
}

/** A run whose process died (deploy, timeout) would otherwise show RUNNING forever. */
export async function failStaleRuns(orgId: string) {
  const cutoff = new Date(Date.now() - STALE_RUN_MINUTES * 60_000)
  await tenantDb(orgId).agentAssignment.updateMany({
    where: { status: "RUNNING", startedAt: { lt: cutoff } },
    data: { status: "FAILED", error: `The run didn't finish within ${STALE_RUN_MINUTES} minutes and was stopped.`, completedAt: new Date() },
  })
}

export async function createAssignment(params: {
  orgId: string
  userId: string
  agentKey: AgentKey | "auto"
  collaboratorKeys: AgentKey[]
  title: string
  objective: string
  constraints?: string
  reportType?: string
}) {
  const lead = params.agentKey === "auto" ? null : AGENTS_BY_KEY[params.agentKey]
  const assignment = await tenantDb(params.orgId).agentAssignment.create({
    data: {
      orgId: params.orgId,
      agentKey: params.agentKey,
      collaboratorKeys: params.collaboratorKeys,
      reportType: params.reportType ?? lead?.defaultReportType ?? "management_decision",
      title: params.title,
      objective: params.objective,
      constraints: params.constraints || null,
      createdById: params.userId,
    },
  })
  await logAudit({ orgId: params.orgId, userId: params.userId, action: "create", entityType: "AgentAssignment", entityId: assignment.id, after: assignment })
  return assignment
}
