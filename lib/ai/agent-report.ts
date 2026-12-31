import { z } from "zod"

/**
 * The structured shape of every agent report — every section the brief
 * requires, with each finding carrying its own evidence status so a reader
 * can tell verified internal data from cited-but-unconfirmed web claims and
 * from the agent's own estimates.
 */
export const EVIDENCE_STATUSES = ["internal_data", "cited_source", "estimated", "requires_verification"] as const
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number]

export const EVIDENCE_STATUS_LABELS: Record<EvidenceStatus, string> = {
  internal_data: "Your SupplyX data",
  cited_source: "Cited public source",
  estimated: "Agent estimate",
  requires_verification: "Requires verification",
}

export const agentReportContentSchema = z.object({
  executiveSummary: z.string().describe("3-5 sentence summary a manager can read on its own"),
  objective: z.string(),
  investigationPeriod: z.string().describe("The time period the data/evidence covers, e.g. 'POs from 2026-05-01 to 2026-11-08'"),
  sources: z
    .array(z.object({ title: z.string(), url: z.string().optional().describe("Only for web sources actually retrieved") }))
    .describe("Every information source used — internal SupplyX data sets and every cited web page"),
  findings: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      evidence: z.string().describe("What the finding rests on — tool data, or the URL(s) stating it"),
      evidenceStatus: z.enum(EVIDENCE_STATUSES),
    })
  ),
  comparisonMatrix: z
    .object({
      columns: z.array(z.string()).describe("First column is the entity name, e.g. 'Supplier'"),
      rows: z.array(z.array(z.string())).describe("One row per entity, same order as columns; use 'Not found' for unknown values — never guess"),
    })
    .optional()
    .describe("Include when comparing suppliers, quotes, carriers or options"),
  analysis: z.string(),
  risksAndLimitations: z.array(z.string()).describe("Risks found AND what the investigation could not determine / missing information"),
  recommendations: z.array(
    z.object({ recommendation: z.string(), rationale: z.string(), priority: z.enum(["high", "medium", "low"]) })
  ),
  actionsTaken: z.array(z.string()).describe("Only actions actually performed by tools during this assignment"),
  nextSteps: z.array(z.string()),
})

export type AgentReportContent = z.infer<typeof agentReportContentSchema>
