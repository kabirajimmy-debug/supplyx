import { generateText } from "ai"
import { tenantDb } from "@/lib/tenant-db"
import { computeRiskItems, type RiskItem } from "@/lib/risk"
import { isAiConfigured, getAiModel, NARRATION_TIMEOUT_MS } from "@/lib/ai/client"
import { logAiSuggestion } from "@/lib/ai/log"

export type AdvisorItem = RiskItem

/** Budget lines where actual committed spend this period has exceeded the budgeted amount. */
async function computeBudgetOverruns(orgId: string): Promise<AdvisorItem[]> {
  const db = tenantDb(orgId)
  const period = new Date().toISOString().slice(0, 7)

  const [budgets, purchaseOrders] = await Promise.all([
    db.budget.findMany({ where: { period }, include: { category: { select: { name: true } } } }),
    db.purchaseOrder.findMany({
      where: {
        status: { in: ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"] },
        createdAt: { gte: new Date(`${period}-01`), lt: new Date(new Date(`${period}-01`).setMonth(new Date(`${period}-01`).getMonth() + 1)) },
      },
      include: { lines: { include: { product: { select: { categoryId: true } } } } },
    }),
  ])

  const actualByCategory = new Map<string, number>()
  for (const po of purchaseOrders) {
    for (const line of po.lines) {
      const categoryId = line.product?.categoryId
      if (!categoryId) continue
      const amount = Number(line.qty) * Number(line.unitPrice)
      actualByCategory.set(categoryId, (actualByCategory.get(categoryId) ?? 0) + amount)
    }
  }

  const items: AdvisorItem[] = []
  for (const b of budgets) {
    const actual = actualByCategory.get(b.categoryId) ?? 0
    const budgeted = Number(b.amount)
    if (budgeted > 0 && actual > budgeted) {
      const overPercent = Math.round(((actual - budgeted) / budgeted) * 100)
      items.push({
        dimension: "Budget overrun",
        level: overPercent >= 50 ? "CRITICAL" : overPercent >= 25 ? "HIGH" : "MEDIUM",
        subject: b.category.name,
        detail: `${period}: spent ${actual.toFixed(0)} against a budget of ${budgeted.toFixed(0)} (${overPercent}% over)`,
        entityType: "Budget",
        entityId: b.id,
      })
    }
  }
  return items
}

/** POs with a fully-invoiced line whose price/qty doesn't reconcile against what was received. */
async function computeMatchMismatches(orgId: string): Promise<AdvisorItem[]> {
  const db = tenantDb(orgId)
  const pos = await db.purchaseOrder.findMany({
    where: { status: { in: ["PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"] } },
    include: { lines: { include: { invoiceLines: true } } },
    take: 200,
  })

  const items: AdvisorItem[] = []
  for (const po of pos) {
    const mismatched = po.lines.some((line) => {
      const invoicedQty = line.invoiceLines.reduce((sum, il) => sum + Number(il.qty), 0)
      if (invoicedQty === 0) return false
      const priceMismatch = line.invoiceLines.some((il) => Math.abs(Number(il.unitPrice) - Number(line.unitPrice)) >= 0.01)
      const receivedQty = Number(line.receivedQty)
      const orderedQty = Number(line.qty)
      const fullyMatched = receivedQty === orderedQty && invoicedQty === orderedQty && !priceMismatch
      return !fullyMatched && (invoicedQty > 0 || priceMismatch)
    })
    if (mismatched) {
      items.push({
        dimension: "3-way match mismatch",
        level: "MEDIUM",
        subject: `PO ${po.poNumber}`,
        detail: "Received/invoiced quantity or price doesn't reconcile with the order",
        entityType: "PurchaseOrder",
        entityId: po.id,
      })
    }
  }
  return items
}

export async function computeAdvisorItems(orgId: string): Promise<AdvisorItem[]> {
  const [risk, overruns, mismatches] = await Promise.all([
    computeRiskItems(orgId),
    computeBudgetOverruns(orgId),
    computeMatchMismatches(orgId),
  ])
  const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
  return [...risk, ...overruns, ...mismatches].sort((a, b) => order[a.level] - order[b.level])
}

/** Optional one-paragraph "what to focus on" narrative over the already-computed items. Returns null if AI isn't configured. */
export async function generateAdvisorSummary(orgId: string, userId: string | null, items: AdvisorItem[]): Promise<string | null> {
  if (!isAiConfigured() || items.length === 0) return null

  const top = items.slice(0, 12).map((i) => `- [${i.level}] ${i.dimension}: ${i.subject} — ${i.detail}`).join("\n")

  const { text } = await generateText({
    model: getAiModel("narration"),
    system:
      "You are a supply chain advisor. Given a list of already-detected risk/exception items (real data, not hypothetical), " +
      "write a concise 2-4 sentence brief prioritizing what a procurement/ops lead should look at first today. " +
      "Don't invent numbers or items beyond what's listed. Plain prose, no markdown headers.",
    prompt: `Current flagged items (most severe first):\n${top}`,
    // Narration only: never let a slow or unreachable AI service hold anything up.
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(NARRATION_TIMEOUT_MS),
  })

  await logAiSuggestion({ orgId, userId, type: "advisor_summary", input: { itemCount: items.length }, output: { text } })
  return text
}
