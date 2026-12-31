"use client"

import { ExternalLink } from "lucide-react"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EVIDENCE_STATUS_LABELS, type AgentReportContent, type EvidenceStatus } from "@/lib/ai/agent-report"

const EVIDENCE_TONES: Record<EvidenceStatus, StatusTone> = {
  internal_data: "success",
  cited_source: "info",
  estimated: "special",
  requires_verification: "warning",
}

const PRIORITY_TONES: Record<"high" | "medium" | "low", StatusTone> = { high: "danger", medium: "warning", low: "faint" }

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-ink-muted">{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-ink">{children}</CardContent>
    </Card>
  )
}

function Bullets({ items, empty = "None." }: { items: string[]; empty?: string }) {
  if (items.length === 0) return <p className="text-ink-faint">{empty}</p>
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  )
}

export function ReportView({ content, pendingApprovals }: { content: AgentReportContent; pendingApprovals: string[] }) {
  return (
    <div className="space-y-4">
      <Card className="border-brand/30 bg-brand/5">
        <CardContent className="space-y-2 p-4 text-sm">
          <p className="font-semibold text-ink">Executive summary</p>
          <p className="text-ink">{content.executiveSummary}</p>
          <p className="text-xs text-ink-faint">
            Agent report. Each finding is labelled with what it rests on — your own SupplyX data, a cited public source (not independently verified), or the agent&apos;s estimate.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Objective">
          <p>{content.objective}</p>
        </Section>
        <Section title="Investigation period">
          <p>{content.investigationPeriod}</p>
        </Section>
      </div>

      <Section title={`Findings (${content.findings.length})`}>
        <div className="space-y-3">
          {content.findings.map((f, i) => (
            <div key={i} className="rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium">{f.title}</p>
                <StatusBadge label={EVIDENCE_STATUS_LABELS[f.evidenceStatus]} tone={EVIDENCE_TONES[f.evidenceStatus]} />
              </div>
              <p className="mt-1 text-ink-muted">{f.detail}</p>
              <p className="mt-1 break-words text-xs text-ink-faint">Evidence: {f.evidence}</p>
            </div>
          ))}
          {content.findings.length === 0 && <p className="text-ink-faint">No findings.</p>}
        </div>
      </Section>

      {content.comparisonMatrix && content.comparisonMatrix.rows.length > 0 && (
        <Section title="Comparison matrix">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-border">
                  {content.comparisonMatrix.columns.map((c, i) => (
                    <th key={i} className="px-2 py-2 font-semibold uppercase tracking-wide text-ink-muted">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {content.comparisonMatrix.rows.map((r, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    {r.map((c, j) => (
                      <td key={j} className={`px-2 py-2 align-top ${j === 0 ? "font-medium text-ink" : c === "Not found" ? "text-ink-faint" : "text-ink"}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Section title="Analysis">
        <p className="whitespace-pre-line">{content.analysis}</p>
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Risks & limitations">
          <Bullets items={content.risksAndLimitations} />
        </Section>
        <Section title="Recommendations">
          <div className="space-y-2">
            {content.recommendations.map((r, i) => (
              <div key={i}>
                <div className="flex items-start gap-2">
                  <StatusBadge label={r.priority} tone={PRIORITY_TONES[r.priority]} className="capitalize" />
                  <p className="font-medium">{r.recommendation}</p>
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">{r.rationale}</p>
              </div>
            ))}
            {content.recommendations.length === 0 && <p className="text-ink-faint">None.</p>}
          </div>
        </Section>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Section title="Actions taken">
          <Bullets items={content.actionsTaken} />
        </Section>
        <Section title="Pending approvals">
          <Bullets items={pendingApprovals} />
        </Section>
        <Section title="Next steps">
          <Bullets items={content.nextSteps} />
        </Section>
      </div>

      <Section title={`Information sources (${content.sources.length})`}>
        <ul className="space-y-1.5">
          {content.sources.map((src, i) => (
            <li key={i} className="break-words">
              {src.url ? (
                <a href={src.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-brand hover:underline">
                  {src.title} <ExternalLink className="size-3" />
                </a>
              ) : (
                <span>{src.title}</span>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
