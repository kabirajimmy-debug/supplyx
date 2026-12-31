import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { forecastProductDemand } from "@/lib/ai/forecasting"

/** Inventory Agent — stock levels, reorder-point risk, and demand forecasting. */
export function buildInventoryAgentTools(db: TenantDb) {
  return {
    getUpcomingStockouts: tool({
      description: "Lists active products that are out of stock or at/below their reorder point.",
      inputSchema: z.object({ limit: z.number().int().positive().max(20).default(10) }),
      execute: async ({ limit }) => {
        const products = await db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, sku: true, name: true, reorderPoint: true } })
        const stockRows = await db.inventoryTransaction.groupBy({ by: ["productId"], _sum: { qty: true } })
        const stockMap = new Map(stockRows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))

        const atRisk = products
          .map((p) => ({ ...p, onHand: stockMap.get(p.id) ?? 0 }))
          .filter((p) => p.onHand <= 0 || (p.reorderPoint != null && p.onHand <= p.reorderPoint))
          .sort((a, b) => a.onHand - b.onHand)
          .slice(0, limit)

        return { products: atRisk }
      },
    }),

    forecastDemand: tool({
      description:
        "Forecasts next month's demand for a product using a deterministic linear trend over its real consumption " +
        "history (not a trained ML model — plain regression, always returned with its confidence level). Returns " +
        "null-equivalent 'no history' if the product has no ISSUE transactions to forecast from.",
      inputSchema: z.object({
        productNameOrSku: z.string().describe("The product to forecast, by name or SKU (partial match ok)"),
        monthsOfHistory: z.number().int().positive().max(24).default(6),
      }),
      execute: async ({ productNameOrSku, monthsOfHistory }) => {
        const product = await db.product.findFirst({
          where: { OR: [{ name: { contains: productNameOrSku, mode: "insensitive" } }, { sku: { contains: productNameOrSku, mode: "insensitive" } }] },
          select: { id: true, name: true, sku: true },
        })
        if (!product) return { found: false, error: `No product found matching "${productNameOrSku}"` }

        const forecast = await forecastProductDemand(db, product.id, monthsOfHistory)
        if (!forecast) return { found: true, product: product.name, hasHistory: false }

        return { found: true, product: product.name, hasHistory: true, forecast }
      },
    }),
  }
}
