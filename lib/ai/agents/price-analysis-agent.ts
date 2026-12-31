import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"

/** Procurement Intelligence Agent — unit-price anomaly detection over the org's real PO line history. */
export function buildPriceAnalysisTools(db: TenantDb) {
  return {
    detectPriceAnomalies: tool({
      description:
        "Compares every PO line's unit price with the median unit price paid for the same product (same currency) over a period, and " +
        "returns lines priced above the median by more than the threshold — plus each product's min/median/max and which supplier was cheapest.",
      inputSchema: z.object({
        monthsBack: z.number().int().positive().max(36).default(6),
        thresholdPercent: z.number().positive().max(500).default(15),
      }),
      execute: async ({ monthsBack, thresholdPercent }) => {
        const since = new Date()
        since.setMonth(since.getMonth() - monthsBack)
        const lines = await db.purchaseOrder.findMany({
          where: { createdAt: { gte: since }, status: { not: "CANCELLED" } },
          select: {
            poNumber: true,
            currency: true,
            createdAt: true,
            supplier: { select: { name: true } },
            lines: { where: { productId: { not: null } }, select: { productId: true, description: true, unitPrice: true, qty: true, product: { select: { name: true, sku: true } } } },
          },
        })

        type Row = { poNumber: string; supplier: string; date: string; unitPrice: number; qty: number; product: string }
        const groups = new Map<string, Row[]>()
        for (const po of lines) {
          for (const l of po.lines) {
            const key = `${l.productId}|${po.currency}`
            const rows = groups.get(key) ?? []
            rows.push({
              poNumber: po.poNumber,
              supplier: po.supplier.name,
              date: po.createdAt.toISOString().slice(0, 10),
              unitPrice: Number(l.unitPrice),
              qty: Number(l.qty),
              product: l.product ? `${l.product.name} (${l.product.sku})` : l.description,
            })
            groups.set(key, rows)
          }
        }

        const products = []
        const anomalies = []
        for (const [key, rows] of groups) {
          if (rows.length < 2) continue // a single purchase has nothing to compare against
          const currency = key.split("|")[1]
          const sorted = rows.map((r) => r.unitPrice).sort((a, b) => a - b)
          const mid = Math.floor(sorted.length / 2)
          const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
          const cheapest = rows.reduce((a, b) => (b.unitPrice < a.unitPrice ? b : a))
          products.push({ product: rows[0].product, currency, purchases: rows.length, min: sorted[0], median, max: sorted[sorted.length - 1], cheapestSupplier: cheapest.supplier })
          for (const r of rows) {
            const overPercent = median > 0 ? ((r.unitPrice - median) / median) * 100 : 0
            if (overPercent > thresholdPercent) anomalies.push({ ...r, currency, median, overMedianPercent: Math.round(overPercent * 10) / 10 })
          }
        }

        return {
          periodStart: since.toISOString().slice(0, 10),
          productsCompared: products.length,
          products: products.slice(0, 30),
          anomalies: anomalies.sort((a, b) => b.overMedianPercent - a.overMedianPercent).slice(0, 30),
        }
      },
    }),
  }
}
