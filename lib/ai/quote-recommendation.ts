import { generateText } from "ai"
import { tenantDb } from "@/lib/tenant-db"
import { isAiConfigured, getAiModel, NARRATION_TIMEOUT_MS } from "@/lib/ai/client"
import { logAiSuggestion } from "@/lib/ai/log"

/**
 * A short comparative recommendation across an RFQ's submitted quotations —
 * weighing landed cost against the supplier's real quality/delivery/risk
 * scores, not just picking the lowest price. Returns null if AI isn't
 * configured or there's nothing to compare yet.
 */
export async function generateQuoteRecommendation(orgId: string, userId: string | null, rfqId: string): Promise<string | null> {
  if (!isAiConfigured()) return null

  const db = tenantDb(orgId)
  const rfq = await db.rFQ.findUnique({
    where: { id: rfqId },
    include: {
      lines: true,
      quotations: {
        where: { status: "SUBMITTED" },
        include: { supplier: true, lines: { include: { rfqLine: true } } },
      },
    },
  })
  if (!rfq || rfq.quotations.length < 2) return null

  const comparisons = rfq.quotations.map((q) => {
    const linesTotal = q.lines.reduce((sum, line) => sum + Number(line.unitPrice) * Number(line.rfqLine.qty), 0)
    const landedCost = linesTotal + Number(q.freightCost ?? 0) + Number(q.dutyCost ?? 0)
    return {
      supplier: q.supplier.name,
      currency: q.currency,
      landedCost,
      qualityScore: q.supplier.qualityScore,
      deliveryScore: q.supplier.deliveryScore,
      riskScore: q.supplier.riskScore,
      leadTimeDays: Math.max(...q.lines.map((l) => l.leadTimeDays ?? 0)),
    }
  })

  const list = comparisons
    .map((c) => `- ${c.supplier}: landed cost ${c.currency} ${c.landedCost.toFixed(2)}, quality ${c.qualityScore}, delivery ${c.deliveryScore}, risk ${c.riskScore}, lead time ${c.leadTimeDays}d`)
    .join("\n")

  const { text } = await generateText({
    model: getAiModel("narration"),
    system:
      "You are a procurement analyst. Given submitted quotations for one RFQ (real data), recommend which supplier to " +
      "award in 2-3 sentences, weighing landed cost against quality/delivery/risk scores and lead time — don't just " +
      "pick the lowest price if the data suggests a real tradeoff. Only use the numbers given.",
    prompt: `RFQ: ${rfq.title}\nQuotations:\n${list}`,
    // Narration only: one attempt, bounded, so the RFQ page never hangs on it.
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(NARRATION_TIMEOUT_MS),
  })

  await logAiSuggestion({
    orgId,
    userId,
    type: "quote_recommendation",
    entityType: "RFQ",
    entityId: rfqId,
    input: { comparisons },
    output: { text },
  })

  return text
}
