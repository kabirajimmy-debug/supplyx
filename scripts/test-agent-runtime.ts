/**
 * SupplyX AI Agent Workforce — runtime, approval and isolation tests.
 * Drives lib/ai/agent-runtime.ts with a scripted MockLanguageModelV4 (no
 * real LLM calls, no cost), then checks: step trail recording incl. a
 * consultAgent sub-run; Supplier Intelligence writes + the anti-fabrication
 * source cross-check; approval-gated actions (approve executes through the
 * real lib function, reject doesn't, double-decide is refused); auto agent
 * selection; and cross-tenant isolation of every new table.
 *
 * Run: pnpm exec tsx scripts/test-agent-runtime.ts
 * Exits non-zero on any failure. Cleans up every row it creates.
 */
import { config } from "dotenv"

type Content = Record<string, unknown>

function result(content: Content[], finish: "tool-calls" | "stop" = "stop") {
  return {
    content,
    finishReason: { unified: finish, raw: finish },
    usage: { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 10, text: 10, reasoning: 0 } },
    warnings: [],
  }
}
const call = (toolName: string, input: unknown, id: string): Content => ({ type: "tool-call", toolCallId: id, toolName, input: JSON.stringify(input) })
const text = (t: string): Content => ({ type: "text", text: t })

const REPORT = {
  executiveSummary: "Test summary.",
  objective: "Test objective",
  investigationPeriod: "Test period",
  sources: [{ title: "Example Motors — About", url: "https://example-motors.cn/about" }],
  findings: [{ title: "Found one manufacturer", detail: "d", evidence: "https://example-motors.cn/about", evidenceStatus: "cited_source" }],
  analysis: "a",
  risksAndLimitations: ["r"],
  recommendations: [{ recommendation: "rec", rationale: "why", priority: "high" }],
  actionsTaken: ["Recorded 2 suppliers"],
  nextSteps: ["Approve requisition"],
}

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })
  const { MockLanguageModelV4 } = await import("ai/test")
  const { prisma } = await import("@/lib/prisma")
  const { tenantDb } = await import("@/lib/tenant-db")
  const { createAssignment, runAssignment } = await import("@/lib/ai/agent-runtime")
  const { decideAgentAction, AgentActionError } = await import("@/lib/ai/agent-actions")

  const northwind = await prisma.organization.findUniqueOrThrow({ where: { slug: "northwind-manufacturing" } })
  const efficraft = await prisma.organization.findUniqueOrThrow({ where: { slug: "efficraft-industrial-supply" } })
  const user = await prisma.user.findFirstOrThrow({ where: { orgId: northwind.id, status: "active" } })

  let failures = 0
  const check = (ok: boolean, label: string) => {
    console.log(`${ok ? "✓" : "✗ FAIL —"} ${label}`)
    if (!ok) failures++
  }

  const createdAssignments: string[] = []
  const createdRequisitions: string[] = []
  const intelNames = ["Agent Runtime Test Motor Co", "Agent Runtime Test Unsourced Co"]

  try {
    // ---- Run 1: supplier_discovery lead, consults procurement ----
    const scripted = [
      result(
        [
          { type: "source", sourceType: "url", id: "s1", url: "https://example-motors.cn/about", title: "Example Motors — About" },
          call("recordDiscoveredSupplier", { name: intelNames[0], supplierType: "MANUFACTURER", country: "China", city: "Ningbo", productCategories: ["electric motors"], sourceUrls: ["https://www.example-motors.cn/about/"], certifications: ["ISO 9001"] }, "c1"),
          call("recordDiscoveredSupplier", { name: intelNames[1], supplierType: "DISTRIBUTOR", country: "Vietnam", productCategories: ["electric motors"], sourceUrls: ["https://never-retrieved.example.org/page"] }, "c2"),
        ],
        "tool-calls"
      ),
      result([call("consultAgent", { agentKey: "procurement", task: "Check our PO history for electric motors." }, "c3")], "tool-calls"),
      result([text("Procurement: no electric motor purchase history on record.")]), // the consulted sub-agent's only step
      result(
        [
          call("requestCreateRequisition", { title: "Buy 10 sample motors", rationale: "Sampling", payload: { currency: "USD", lines: [{ description: "Sample motor", qty: 10, uom: "EA" }] } }, "c4"),
          call("requestCreateRequisition", { title: "Malformed", rationale: "x", payload: { currency: "USD", lines: [] } }, "c5"),
        ],
        "tool-calls"
      ),
      result([text("Findings write-up: recorded two suppliers; requisition submitted for approval.")]),
      result([text(JSON.stringify(REPORT))]), // structured report call
    ]
    let i = 0
    const model = new MockLanguageModelV4({ doGenerate: async () => scripted[Math.min(i++, scripted.length - 1)] as never })

    const a1 = await createAssignment({ orgId: northwind.id, userId: user.id, agentKey: "supplier_discovery", collaboratorKeys: ["procurement"], title: "TEST agent runtime", objective: "Find electric motor manufacturers (test)." })
    createdAssignments.push(a1.id)
    await runAssignment(a1.id, { model })

    const run1 = await prisma.agentAssignment.findUniqueOrThrow({ where: { id: a1.id }, include: { steps: true, report: true, actionRequests: true } })
    check(run1.status === "AWAITING_APPROVAL", `assignment ends AWAITING_APPROVAL (got ${run1.status}${run1.error ? `: ${run1.error}` : ""})`)
    check(run1.steps.some((s) => s.toolName === "recordDiscoveredSupplier"), "tool calls recorded in the step trail")
    check(run1.steps.some((s) => s.agentKey === "procurement"), "consulted procurement agent's steps recorded under its own agentKey")
    check(!!run1.report && (run1.report.content as { executiveSummary?: string }).executiveSummary === "Test summary.", "structured report saved")
    check(run1.actionRequests.length === 1 && run1.actionRequests[0].status === "PENDING", "valid request → 1 PENDING action; malformed request rejected at the tool")
    check(run1.summary === "Test summary.", "assignment summary set from report")

    const intel = await prisma.supplierIntelligenceRecord.findMany({ where: { orgId: northwind.id, name: { in: intelNames } } })
    const sourced = intel.find((r) => r.name === intelNames[0])
    const unsourced = intel.find((r) => r.name === intelNames[1])
    check(!!sourced && sourced.verificationStatus === "UNVERIFIED", "discovered supplier saved as UNVERIFIED")
    check(!!sourced && !sourced.missingInformation.some((m) => m.includes("not among the pages retrieved")), "supplier citing a retrieved page is NOT flagged (www/trailing-slash normalised)")
    check(!!unsourced && unsourced.missingInformation.some((m) => m.includes("not among the pages retrieved")), "supplier citing an unretrieved page IS flagged")
    check(!!sourced && sourced.latitude != null, `geocoded (${sourced?.locationPrecision ?? "none"} precision)`)

    const lesson = await prisma.agentMemory.findFirst({ where: { orgId: northwind.id, sourceAssignmentId: a1.id } })
    check(!!lesson && lesson.kind === "LESSON" && !lesson.isVerified, "LESSON memory written as unverified")
    const notif = await prisma.notification.findFirst({ where: { orgId: northwind.id, userId: user.id, type: `agent_assignment:${a1.id}` } })
    check(!!notif, "creator notified")

    // ---- Isolation ----
    const e = tenantDb(efficraft.id)
    check((await e.agentAssignment.findFirst({ where: { id: a1.id } })) === null, "Efficraft can't read Northwind's assignment")
    check((await e.agentReport.findMany({ where: { assignmentId: a1.id } })).length === 0, "Efficraft can't read Northwind's report")
    check((await e.supplierIntelligenceRecord.findMany({ where: { name: { in: intelNames } } })).length === 0, "Efficraft can't read Northwind's supplier intelligence")
    check((await e.agentMemory.findMany({ where: { sourceAssignmentId: a1.id } })).length === 0, "Efficraft can't read Northwind's agent memory")
    const actionId = run1.actionRequests[0].id
    try {
      await decideAgentAction(efficraft.id, user.id, actionId, "approve")
      check(false, "Efficraft can't approve Northwind's action")
    } catch (err) {
      check(err instanceof AgentActionError && err.status === 404, "Efficraft can't approve Northwind's action (404)")
    }

    // ---- Approval executes through the real lib function ----
    const approved = await decideAgentAction(northwind.id, user.id, actionId, "approve", "test")
    check(approved?.status === "EXECUTED", `approve → EXECUTED (got ${approved?.status}${approved?.executionError ? `: ${approved.executionError}` : ""})`)
    const reqId = (approved?.executionResult as { id?: string } | null)?.id
    if (reqId) createdRequisitions.push(reqId)
    check(!!reqId && !!(await prisma.requisition.findFirst({ where: { id: reqId, orgId: northwind.id } })), "requisition really created in Northwind")
    try {
      await decideAgentAction(northwind.id, user.id, actionId, "approve")
      check(false, "double-decide refused")
    } catch (err) {
      check(err instanceof AgentActionError && err.status === 409, "double-decide refused (409)")
    }
    const settled = await prisma.agentAssignment.findUniqueOrThrow({ where: { id: a1.id } })
    check(settled.status === "COMPLETED", "assignment settles to COMPLETED once no approvals pending")

    // ---- Reject path ----
    const { createAgentActionRequest } = await import("@/lib/ai/agent-actions")
    const pending = await createAgentActionRequest({ orgId: northwind.id, assignmentId: a1.id, agentKey: "procurement", requestedById: user.id, type: "createRequisition", title: "reject me", payload: { currency: "USD", lines: [{ description: "x", qty: 1, uom: "EA" }] } })
    if (pending.ok) {
      const before = await prisma.requisition.count({ where: { orgId: northwind.id } })
      const rejected = await decideAgentAction(northwind.id, user.id, pending.request.id, "reject")
      const after = await prisma.requisition.count({ where: { orgId: northwind.id } })
      check(rejected?.status === "REJECTED" && before === after, "reject → REJECTED and nothing executed")
    } else check(false, "could create a pending action for reject test")

    // ---- Run 2: auto agent selection ----
    const scripted2 = [result([text(JSON.stringify({ result: "risk" }))]), result([text("Risk write-up.")]), result([text(JSON.stringify(REPORT))])]
    let j = 0
    const model2 = new MockLanguageModelV4({ doGenerate: async () => scripted2[Math.min(j++, scripted2.length - 1)] as never })
    const a2 = await createAssignment({ orgId: northwind.id, userId: user.id, agentKey: "auto", collaboratorKeys: [], title: "TEST auto", objective: "Where are we exposed to single-country risk? (test)" })
    createdAssignments.push(a2.id)
    await runAssignment(a2.id, { model: model2 })
    const run2 = await prisma.agentAssignment.findUniqueOrThrow({ where: { id: a2.id } })
    check(run2.agentKey === "risk" && run2.status === "COMPLETED", `auto → resolved to risk and COMPLETED (got ${run2.agentKey}/${run2.status}${run2.error ? `: ${run2.error}` : ""})`)

    // ---- Duplicate trigger is a no-op ----
    await runAssignment(a2.id, { model: model2 })
    check(j === scripted2.length, "re-triggering a finished assignment makes no further model calls")

    // ---- Failure is recorded ----
    const failing = new MockLanguageModelV4({ doGenerate: async () => { throw new Error("invalid x-api-key") } })
    const a3 = await createAssignment({ orgId: northwind.id, userId: user.id, agentKey: "inventory", collaboratorKeys: [], title: "TEST failure", objective: "This run should fail cleanly (test)." })
    createdAssignments.push(a3.id)
    await runAssignment(a3.id, { model: failing })
    const run3 = await prisma.agentAssignment.findUniqueOrThrow({ where: { id: a3.id } })
    check(run3.status === "FAILED" && !!run3.error?.includes("API key"), `provider auth failure → FAILED with a clear message (got: ${run3.error})`)
  } finally {
    for (const id of createdRequisitions) await prisma.requisition.delete({ where: { id } }).catch(() => {})
    await prisma.notification.deleteMany({ where: { orgId: northwind.id, type: { in: createdAssignments.map((id) => `agent_assignment:${id}`) } } })
    await prisma.agentMemory.deleteMany({ where: { sourceAssignmentId: { in: createdAssignments } } })
    await prisma.supplierIntelligenceRecord.deleteMany({ where: { orgId: northwind.id, name: { in: intelNames } } })
    await prisma.agentActionRequest.deleteMany({ where: { assignmentId: { in: createdAssignments } } })
    await prisma.agentAssignment.deleteMany({ where: { id: { in: createdAssignments } } })
    await prisma.$disconnect()
  }

  console.log(failures === 0 ? "\nAll agent runtime checks passed." : `\n${failures} check(s) FAILED.`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
