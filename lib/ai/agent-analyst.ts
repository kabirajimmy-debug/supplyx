import { generateText, Output } from "ai"
import { z } from "zod"
import { aiProviderLabel, getAiModel } from "@/lib/ai/client"
import { researchWeb, type WebSource } from "@/lib/ai/web-research"
import type { AgentReportContent } from "@/lib/ai/agent-report"

/**
 * The analyst step of the hybrid engine. The data engine has already
 * gathered every internal fact for free; this adds what rules can't: an
 * answer to the free-form objective, live web research, and a written
 * analysis. It is two model calls per assignment (research, then synthesis)
 * and it can only ADD to the report — the data engine's own findings,
 * figures and comparison matrix are kept exactly as they were.
 */

const analystSchema = z.object({
  executiveSummary: z.string().describe("3-5 sentences a manager can read on its own: answer the objective first, then the most important internal fact"),
  analysis: z.string().describe("Plain-prose analysis connecting the web research to the organization's own records and the stated constraints"),
  webFindings: z
    .array(
      z.object({
        title: z.string(),
        detail: z.string(),
        evidence: z.string().describe("The source name or site the research gave for this"),
        evidenceStatus: z.enum(["cited_source", "estimated", "requires_verification"]),
      })
    )
    .describe("Findings from the web research only — never restate the internal findings"),
  recommendations: z.array(z.object({ recommendation: z.string(), rationale: z.string(), priority: z.enum(["high", "medium", "low"]) })),
  limitations: z.array(z.string()).describe("What the research could not establish"),
  nextSteps: z.array(z.string()),
})

export interface AnalystInput {
  title: string
  objective: string
  constraints: string | null
  orgName: string
  orgCountry: string | null
  content: AgentReportContent
  record: (kind: "tool_call" | "text", toolName: string | null, input?: unknown, output?: unknown) => Promise<void>
}

export async function enrichReportWithAi({ title, objective, constraints, orgName, orgCountry, content, record }: AnalystInput): Promise<AgentReportContent> {
  const provider = aiProviderLabel() ?? "the AI model"
  const where = orgCountry ? ` The organization is based in ${orgCountry}; assume that market unless the request names another.` : ""
  const request = `Assignment: ${title}\nObjective: ${objective}${constraints ? `\nConstraints: ${constraints}` : ""}`

  // Research is best-effort: without it the analyst still writes up the internal data.
  let research: { text: string; sources: WebSource[] } | null = null
  try {
    research = await researchWeb(
      `${request}\n\nWhat the organization's own records already show: ${content.executiveSummary}`,
      `You are a supply-chain research analyst working for ${orgName}.${where} Search the web for current, specific public information that answers the request: ` +
        "named providers or suppliers, market prices with currency and date, availability, relevant regulations or disruptions. " +
        "Give concrete facts and name the source for each. Say plainly when something could not be found. Never invent companies, prices or contacts."
    )
    await record("tool_call", "web_search", { query: objective }, research.sources.map((s) => ({ url: s.url, title: s.title })))
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error"
    // Search grounding has its own quota, and a free-tier Gemini key may have none even while plain calls work.
    const reason = /quota|RESOURCE_EXHAUSTED|429/i.test(message) ? "this AI key has no web-search quota — enable billing on the provider account to turn web research on" : message.slice(0, 200)
    await record("text", null, undefined, { text: `Web research was unavailable (${reason}) — the analysis uses your records only.` })
  }

  const { output } = await generateText({
    model: getAiModel("chat"),
    output: Output.object({ schema: analystSchema, name: "analyst_addendum" }),
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(90_000),
    system:
      `You are the senior analyst finishing a supply-chain report for ${orgName}.${where} You are given the internal findings (taken directly from the organization's records — these are facts) ` +
      "and a web research write-up (public claims — NOT verified). Answer the objective directly. Use ONLY facts present in those two inputs: do not add companies, prices, figures or sources of your own. " +
      "Mark anything from the web as cited_source, your own reasoning as estimated, and anything uncertain as requires_verification. Apply the stated constraints when recommending. " +
      "If the research does not answer the objective, say so rather than guessing.",
    prompt: [
      request,
      `Internal report (JSON):\n${JSON.stringify({ summary: content.executiveSummary, period: content.investigationPeriod, findings: content.findings, comparison: content.comparisonMatrix, risks: content.risksAndLimitations, recommendations: content.recommendations }).slice(0, 30_000)}`,
      `Web research write-up:\n${research?.text || "(no web research was available)"}`,
      `Pages the research was grounded on:\n${research?.sources.map((s) => `- ${s.title ?? s.url}`).join("\n") || "(none)"}`,
    ].join("\n\n"),
  })
  await record("text", null, undefined, { text: `${provider} wrote the analysis${research ? ` from ${research.sources.length} web source(s) and` : " from"} your records.` })

  const knownSources = new Set(content.sources.map((s) => s.url ?? s.title))
  const priority = { high: 0, medium: 1, low: 2 }
  return {
    ...content,
    executiveSummary: output.executiveSummary,
    analysis:
      `${output.analysis}\n\n` +
      `How this report was made: the figures marked "Your SupplyX data" come straight from your records with no AI involved. ` +
      `${provider} wrote the summary and analysis${research ? " and researched the web with Google Search; web claims are public information that has not been verified" : ""}.`,
    findings: [...output.webFindings, ...content.findings],
    sources: [...content.sources, ...(research?.sources ?? []).filter((s) => !knownSources.has(s.url)).map((s) => ({ title: s.title ?? "Web page", url: s.url }))],
    recommendations: [...content.recommendations, ...output.recommendations].sort((a, b) => priority[a.priority] - priority[b.priority]),
    risksAndLimitations: [...new Set([...content.risksAndLimitations, ...output.limitations])],
    nextSteps: [...new Set([...content.nextSteps, ...output.nextSteps])],
  }
}
