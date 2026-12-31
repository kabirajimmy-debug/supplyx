import type { TenantDb } from "@/lib/tenant-db"

/**
 * A deterministic linear-trend forecast — not a trained ML model, and never
 * presented as one. This is the "don't use an LLM where a deterministic
 * algorithm is more appropriate" principle applied to demand forecasting:
 * ordinary least-squares regression over real monthly consumption history,
 * with the method and confidence always returned alongside the number so
 * nothing is presented as more certain than the underlying data supports.
 */
export function linearTrend(values: number[]): { slope: number; intercept: number; nextValue: number } {
  const n = values.length
  if (n === 0) return { slope: 0, intercept: 0, nextValue: 0 }
  if (n === 1) return { slope: 0, intercept: values[0], nextValue: values[0] }

  const xs = values.map((_, i) => i)
  const sumX = xs.reduce((a, b) => a + b, 0)
  const sumY = values.reduce((a, b) => a + b, 0)
  const sumXY = xs.reduce((sum, x, i) => sum + x * values[i], 0)
  const sumX2 = xs.reduce((sum, x) => sum + x * x, 0)

  const denominator = n * sumX2 - sumX * sumX
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator
  const intercept = (sumY - slope * sumX) / n
  const nextValue = Math.max(0, slope * n + intercept)

  return { slope, intercept, nextValue }
}

export interface DemandForecastResult {
  productId: string
  method: "linear_trend"
  monthlyHistory: { month: string; qty: number }[]
  projectedNextMonthQty: number
  trend: "increasing" | "decreasing" | "flat"
  confidence: "low" | "medium" | "high"
}

/**
 * Forecasts next month's demand (ISSUE-transaction consumption) for one
 * product from its own real transaction history — never fabricated, and
 * explicitly LOW confidence (or refused entirely) when there isn't enough
 * history to say anything meaningful, rather than projecting a false trend
 * from one or two data points.
 */
export async function forecastProductDemand(db: TenantDb, productId: string, monthsBack: number = 6): Promise<DemandForecastResult | null> {
  const since = new Date()
  since.setMonth(since.getMonth() - monthsBack)
  since.setDate(1)
  since.setHours(0, 0, 0, 0)

  const transactions = await db.inventoryTransaction.findMany({
    where: { productId, type: "ISSUE", createdAt: { gte: since } },
    select: { qty: true, createdAt: true },
  })
  if (transactions.length === 0) return null

  const byMonth = new Map<string, number>()
  for (const t of transactions) {
    const key = t.createdAt.toISOString().slice(0, 7) // "YYYY-MM"
    byMonth.set(key, (byMonth.get(key) ?? 0) + Math.abs(Number(t.qty)))
  }

  // Fill in months with zero consumption so the trend isn't skewed by gaps.
  const monthlyHistory: { month: string; qty: number }[] = []
  const cursor = new Date(since)
  const now = new Date()
  while (cursor <= now) {
    const key = cursor.toISOString().slice(0, 7)
    monthlyHistory.push({ month: key, qty: byMonth.get(key) ?? 0 })
    cursor.setMonth(cursor.getMonth() + 1)
  }

  const { slope, nextValue } = linearTrend(monthlyHistory.map((m) => m.qty))
  const trend = Math.abs(slope) < 0.5 ? "flat" : slope > 0 ? "increasing" : "decreasing"
  const confidence = monthlyHistory.length >= 4 ? "medium" : "low"

  return {
    productId,
    method: "linear_trend",
    monthlyHistory,
    projectedNextMonthQty: Math.round(nextValue),
    trend,
    confidence,
  }
}
