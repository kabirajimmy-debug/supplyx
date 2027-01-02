import { generateText } from "ai"
import { tenantDb } from "@/lib/tenant-db"
import { demandForecast } from "@/lib/forecast"
import { isAiConfigured, getAiModel, NARRATION_TIMEOUT_MS } from "@/lib/ai/client"
import { logAiSuggestion } from "@/lib/ai/log"

export interface ReplenishmentSuggestion {
  productId: string
  sku: string
  name: string
  uom: string
  onHand: number
  reorderPoint: number
  suggestedQty: number
  supplierId: string | null
  supplierName: string | null
  estimatedUnitCost: number | null
  alreadyInFlight: boolean
}

/**
 * Proactive sweep over every active product's current stock vs. its reorder
 * point — the same signal lib/inventory.ts's checkReorderPoint() reacts to
 * per-transaction (which auto-drafts a Requisition the moment stock crosses
 * the line), surfaced here as a dashboard view so procurement can see what's
 * low *before* the next transaction fires, and re-check items that already
 * have a draft in flight.
 */
export async function computeReplenishmentSuggestions(orgId: string): Promise<ReplenishmentSuggestion[]> {
  const db = tenantDb(orgId)

  const [products, stockRows, openLines] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE", reorderPoint: { not: null } },
      include: { supplier: { select: { id: true, name: true } } },
    }),
    db.inventoryTransaction.groupBy({ by: ["productId"], where: { stockStatus: "AVAILABLE" }, _sum: { qty: true } }),
    db.requisitionLine.findMany({
      where: { requisition: { status: { in: ["DRAFT", "PENDING_APPROVAL", "APPROVED"] } } },
      select: { productId: true },
    }),
  ])

  const stockMap = new Map(stockRows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
  // Order quantities from the demand forecast where there's history; otherwise the old rule of thumb.
  const forecast = await demandForecast(orgId).catch(() => null)
  const forecastQty = new Map((forecast?.rows ?? []).map((r) => [r.productId, r.suggestedOrderQty]))
  const inFlightProductIds = new Set(openLines.map((l) => l.productId).filter((id): id is string => !!id))

  const suggestions: ReplenishmentSuggestion[] = []
  for (const p of products) {
    const onHand = stockMap.get(p.id) ?? 0
    if (p.reorderPoint == null || onHand > p.reorderPoint) continue

    suggestions.push({
      productId: p.id,
      sku: p.sku,
      name: p.name,
      uom: p.uom,
      onHand,
      reorderPoint: p.reorderPoint,
      suggestedQty: forecastQty.get(p.id) || (p.safetyStock ?? p.reorderPoint) * 2 || 10,
      supplierId: p.supplier?.id ?? null,
      supplierName: p.supplier?.name ?? null,
      estimatedUnitCost: p.cost ? Number(p.cost) : null,
      alreadyInFlight: inFlightProductIds.has(p.id),
    })
  }

  return suggestions.sort((a, b) => a.onHand / Math.max(a.reorderPoint, 1) - b.onHand / Math.max(b.reorderPoint, 1))
}

/** Optional one-line rationale per suggestion, e.g. citing lead time. Returns null if AI isn't configured. */
export async function generateReplenishmentRationale(
  orgId: string,
  userId: string | null,
  suggestions: ReplenishmentSuggestion[]
): Promise<Record<string, string> | null> {
  if (!isAiConfigured() || suggestions.length === 0) return null

  const list = suggestions
    .slice(0, 15)
    .map((s) => `- ${s.productId}: ${s.name} (${s.sku}), ${s.onHand} on hand vs reorder point ${s.reorderPoint}, supplier: ${s.supplierName ?? "none set"}`)
    .join("\n")

  const { text } = await generateText({
    model: getAiModel("narration"),
    system:
      "You write one short rationale sentence (max ~20 words) per product for a procurement replenishment list. " +
      'Respond with ONLY a JSON object mapping productId -> sentence, no markdown, e.g. {"abc123":"..."}. ' +
      "Base it only on the data given — don't invent lead times or numbers not provided.",
    prompt: list,
    // Narration only: the suggestions are shown without it if the AI service is slow.
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(NARRATION_TIMEOUT_MS),
  })

  let parsed: Record<string, string> | null = null
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : null
  } catch {
    parsed = null
  }

  await logAiSuggestion({ orgId, userId, type: "replenishment_rationale", input: { count: suggestions.length }, output: parsed ?? { raw: text } })
  return parsed
}
