import { Document, Page, Text, View, StyleSheet, pdf, Link } from "@react-pdf/renderer"
import * as XLSX from "xlsx"
import { EVIDENCE_STATUS_LABELS, type AgentReportContent } from "@/lib/ai/agent-report"

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 9.5, fontFamily: "Helvetica", color: "#1A1A1A", lineHeight: 1.4 },
  brand: { fontSize: 10, fontWeight: 700, color: "#F5541D" },
  title: { fontSize: 16, fontWeight: 700, marginTop: 4 },
  meta: { fontSize: 8, color: "#6B6660", marginTop: 2, marginBottom: 12 },
  h2: { fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 4, paddingBottom: 2, borderBottomWidth: 1, borderBottomColor: "#E8E4DD" },
  item: { marginBottom: 5 },
  bold: { fontWeight: 700 },
  muted: { color: "#6B6660", fontSize: 8.5 },
  tag: { fontSize: 7.5, color: "#6B6660" },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E8E4DD", paddingVertical: 3 },
  cell: { flex: 1, paddingRight: 4, fontSize: 8 },
  headCell: { flex: 1, paddingRight: 4, fontSize: 7.5, fontWeight: 700, color: "#6B6660" },
})

export interface ReportExportMeta {
  title: string
  agentName: string
  reportTypeLabel: string
  createdAt: string
  pendingApprovals: string[]
}

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <Text style={s.muted}>None.</Text>
  return (
    <View>
      {items.map((t, i) => (
        <Text key={i} style={s.item}>
          • {t}
        </Text>
      ))}
    </View>
  )
}

function ReportPdf({ content, meta }: { content: AgentReportContent; meta: ReportExportMeta }) {
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>Global Supply Chain Cloud · SupplyX AI Agent Workforce</Text>
        <Text style={s.title}>{meta.title}</Text>
        <Text style={s.meta}>
          {meta.reportTypeLabel} · {meta.agentName} · {new Date(meta.createdAt).toLocaleString()} · AI-generated: verify before acting
        </Text>

        <Text style={s.h2}>Executive summary</Text>
        <Text>{content.executiveSummary}</Text>

        <Text style={s.h2}>Assignment objective</Text>
        <Text>{content.objective}</Text>
        <Text style={s.muted}>Investigation period: {content.investigationPeriod}</Text>

        <Text style={s.h2}>Findings</Text>
        {content.findings.map((f, i) => (
          <View key={i} style={s.item} wrap={false}>
            <Text style={s.bold}>{f.title}</Text>
            <Text>{f.detail}</Text>
            <Text style={s.tag}>
              Evidence ({EVIDENCE_STATUS_LABELS[f.evidenceStatus]}): {f.evidence}
            </Text>
          </View>
        ))}

        {content.comparisonMatrix && content.comparisonMatrix.rows.length > 0 && (
          <View>
            <Text style={s.h2}>Comparison matrix</Text>
            <View style={s.row}>
              {content.comparisonMatrix.columns.map((c, i) => (
                <Text key={i} style={s.headCell}>
                  {c}
                </Text>
              ))}
            </View>
            {content.comparisonMatrix.rows.map((r, i) => (
              <View key={i} style={s.row} wrap={false}>
                {r.map((c, j) => (
                  <Text key={j} style={s.cell}>
                    {c}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}

        <Text style={s.h2}>Analysis</Text>
        <Text>{content.analysis}</Text>

        <Text style={s.h2}>Risks and limitations</Text>
        <List items={content.risksAndLimitations} />

        <Text style={s.h2}>Recommendations</Text>
        {content.recommendations.map((r, i) => (
          <View key={i} style={s.item} wrap={false}>
            <Text style={s.bold}>
              [{r.priority.toUpperCase()}] {r.recommendation}
            </Text>
            <Text style={s.muted}>{r.rationale}</Text>
          </View>
        ))}

        <Text style={s.h2}>Actions taken</Text>
        <List items={content.actionsTaken} />

        <Text style={s.h2}>Pending approvals</Text>
        <List items={meta.pendingApprovals} />

        <Text style={s.h2}>Next steps</Text>
        <List items={content.nextSteps} />

        <Text style={s.h2}>Information sources</Text>
        {content.sources.map((src, i) =>
          src.url ? (
            <Link key={i} src={src.url} style={s.item}>
              {src.title} — {src.url}
            </Link>
          ) : (
            <Text key={i} style={s.item}>
              {src.title}
            </Text>
          )
        )}
      </Page>
    </Document>
  )
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60) || "agent-report"

export async function exportAgentReportPdf(content: AgentReportContent, meta: ReportExportMeta) {
  download(await pdf(<ReportPdf content={content} meta={meta} />).toBlob(), `${slug(meta.title)}.pdf`)
}

/** One workbook, one sheet per tabular section — findings, comparison matrix, recommendations, sources. */
export function exportAgentReportExcel(content: AgentReportContent, meta: ReportExportMeta) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["Report", meta.title],
      ["Type", meta.reportTypeLabel],
      ["Agent", meta.agentName],
      ["Generated", new Date(meta.createdAt).toLocaleString()],
      ["Objective", content.objective],
      ["Investigation period", content.investigationPeriod],
      ["Executive summary", content.executiveSummary],
      ["Analysis", content.analysis],
    ]),
    "Summary"
  )
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(content.findings.map((f) => ({ Finding: f.title, Detail: f.detail, Evidence: f.evidence, "Evidence status": EVIDENCE_STATUS_LABELS[f.evidenceStatus] }))),
    "Findings"
  )
  if (content.comparisonMatrix?.rows.length) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([content.comparisonMatrix.columns, ...content.comparisonMatrix.rows]), "Comparison")
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(content.recommendations.map((r) => ({ Priority: r.priority, Recommendation: r.recommendation, Rationale: r.rationale }))),
    "Recommendations"
  )
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["Risks and limitations"],
      ...content.risksAndLimitations.map((r) => [r]),
      [],
      ["Pending approvals"],
      ...meta.pendingApprovals.map((r) => [r]),
      [],
      ["Next steps"],
      ...content.nextSteps.map((r) => [r]),
    ]),
    "Risks & next steps"
  )
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(content.sources.map((src) => ({ Source: src.title, URL: src.url ?? "" }))), "Sources")
  XLSX.writeFile(wb, `${slug(meta.title)}.xlsx`)
}
