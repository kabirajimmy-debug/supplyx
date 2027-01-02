import { tenantDb } from "@/lib/tenant-db"
import { getStockLevels } from "@/lib/inventory"

/**
 * Demand forecasting from the stock ledger. Demand is what left stock to be
 * used or sold (deliveries, production and other issues) less customer
 * returns, bucketed by calendar month. The next months are forecast with
 * Holt's linear (trend) exponential smoothing; variability gives a safety
 * stock for a 95% service level over the supplier lead time.
 */

const MONTHS = 12
const HORIZON = 3
const ALPHA = 0.3
const BETA = 0.2
const PHI = 0.9 // trend damping
const Z_95 = 1.65
const DEFAULT_LEAD_DAYS = 14
const REVIEW_DAYS = 30

const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`

/** Holt's linear smoothing; falls back to the mean for short or flat histories. */
export function holtForecast(series: number[], horizon = HORIZON, alpha = ALPHA, beta = BETA): number[] {
  const nonZeroFrom = series.findIndex((v) => v > 0)
  const s = nonZeroFrom < 0 ? [] : series.slice(nonZeroFrom)
  if (s.length === 0) return Array(horizon).fill(0)
  if (s.length < 3) {
    const mean = s.reduce((a, b) => a + b, 0) / s.length
    return Array(horizon).fill(mean)
  }
  // Start from the average of the first points and the slope across the whole
  // history (not the first two points, which makes noisy series swing), and
  // damp the trend so it doesn't run away.
  const head = s.slice(0, Math.min(3, s.length))
  let level = head.reduce((a, b) => a + b, 0) / head.length
  let trend = (s[s.length - 1] - s[0]) / (s.length - 1)
  for (let i = 1; i < s.length; i++) {
    const prevLevel = level
    level = alpha * s[i] + (1 - alpha) * (level + PHI * trend)
    trend = beta * (level - prevLevel) + (1 - beta) * PHI * trend
  }
  let damp = 0
  return Array.from({ length: horizon }, (_, h) => {
    damp += PHI ** (h + 1)
    return Math.max(0, level + damp * trend)
  })
}

function stdDev(xs: number[]) {
  if (xs.length < 2) return 0
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1))
}

export interface ForecastRow {
  productId: string
  sku: string
  name: string
  uom: string
  history: { month: string; qty: number }[]
  forecast: { month: string; qty: number }[]
  trendPercent: number | null
  onHand: number
  onOrder: number
  daysOfCover: number | null
  leadTimeDays: number
  leadTimeSource: "product source" | "supplier" | "default"
  reorderPoint: number | null
  safetyStock: number | null
  suggestedReorderPoint: number
  suggestedSafetyStock: number
  suggestedOrderQty: number
  supplierName: string | null
}

export async function demandForecast(orgId: string): Promise<{ months: string[]; forecastMonths: string[]; rows: ForecastRow[] }> {
  const db = tenantDb(orgId)
  const now = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1))
  const months = Array.from({ length: MONTHS }, (_, i) => monthKey(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1))))
  const forecastMonths = Array.from({ length: HORIZON }, (_, i) => monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1 + i, 1))))

  const moves = await db.inventoryTransaction.findMany({
    where: { createdAt: { gte: start }, OR: [{ type: "ISSUE" }, { type: "RETURN", referenceType: "CustomerReturn" }] },
    select: { productId: true, qty: true, createdAt: true },
  })
  const demand = new Map<string, Map<string, number>>()
  for (const m of moves) {
    const byMonth = demand.get(m.productId) ?? new Map<string, number>()
    byMonth.set(monthKey(m.createdAt), (byMonth.get(monthKey(m.createdAt)) ?? 0) - Number(m.qty))
    demand.set(m.productId, byMonth)
  }

  const products = await db.product.findMany({
    where: { status: "ACTIVE", OR: [{ id: { in: [...demand.keys()] } }, { reorderPoint: { not: null } }] },
    select: {
      id: true, sku: true, name: true, uom: true, reorderPoint: true, safetyStock: true,
      supplier: { select: { name: true, leadTimeDays: true } },
      productSources: { select: { leadTimeDays: true, isPreferred: true, supplier: { select: { name: true } } }, orderBy: { isPreferred: "desc" } },
    },
  })
  const ids = products.map((p) => p.id)
  const [onHand, openLines] = await Promise.all([
    getStockLevels(orgId, ids),
    db.pOLine.findMany({ where: { productId: { in: ids }, po: { status: { in: ["APPROVED", "SENT", "PARTIALLY_RECEIVED"] } } }, select: { productId: true, qty: true, receivedQty: true } }),
  ])
  const onOrder = new Map<string, number>()
  for (const l of openLines) if (l.productId) onOrder.set(l.productId, (onOrder.get(l.productId) ?? 0) + Math.max(0, Number(l.qty) - Number(l.receivedQty)))

  // The current month is partial: scale it up for the forecast input only.
  const dayOfMonth = now.getUTCDate()
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
  const rows: ForecastRow[] = products.map((p) => {
    const byMonth = demand.get(p.id) ?? new Map<string, number>()
    const history = months.map((m) => ({ month: m, qty: Math.max(0, Math.round((byMonth.get(m) ?? 0) * 100) / 100) }))
    const series = history.map((h, i) => (i === history.length - 1 && dayOfMonth < daysInMonth ? (h.qty * daysInMonth) / Math.max(dayOfMonth, 7) : h.qty))
    const f = holtForecast(series)
    const lastSix = series.slice(-6)
    const prevSix = series.slice(-12, -6)
    const avgLast = lastSix.reduce((a, b) => a + b, 0) / 6
    const avgPrev = prevSix.reduce((a, b) => a + b, 0) / 6
    const daily = f[0] / 30
    const preferred = p.productSources.find((s) => s.leadTimeDays != null)
    const lead = preferred?.leadTimeDays ?? p.supplier?.leadTimeDays ?? DEFAULT_LEAD_DAYS
    const sigmaDaily = stdDev(series.slice(series.findIndex((v) => v > 0) >= 0 ? series.findIndex((v) => v > 0) : series.length)) / Math.sqrt(30)
    const ss = Math.ceil(Z_95 * sigmaDaily * Math.sqrt(lead))
    const rop = Math.ceil(daily * lead + ss)
    const stock = onHand.get(p.id) ?? 0
    const ordered = onOrder.get(p.id) ?? 0
    const need = daily * (lead + REVIEW_DAYS) + ss - stock - ordered
    return {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      uom: p.uom,
      history,
      forecast: forecastMonths.map((m, i) => ({ month: m, qty: Math.round(f[i] * 10) / 10 })),
      trendPercent: avgPrev > 0 ? Math.round(((avgLast - avgPrev) / avgPrev) * 100) : null,
      onHand: stock,
      onOrder: ordered,
      daysOfCover: daily > 0 ? Math.floor(stock / daily) : null,
      leadTimeDays: lead,
      leadTimeSource: preferred ? "product source" : p.supplier?.leadTimeDays != null ? "supplier" : "default",
      reorderPoint: p.reorderPoint,
      safetyStock: p.safetyStock,
      suggestedReorderPoint: rop,
      suggestedSafetyStock: ss,
      suggestedOrderQty: need > 0 ? Math.ceil(need) : 0,
      supplierName: preferred?.supplier.name ?? p.supplier?.name ?? null,
    }
  })
  rows.sort((a, b) => (a.daysOfCover ?? 1e9) - (b.daysOfCover ?? 1e9) || b.forecast[0].qty - a.forecast[0].qty)
  return { months, forecastMonths, rows }
}
