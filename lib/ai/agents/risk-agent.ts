import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { computeRiskItems } from "@/lib/risk"

/** Supply Chain Risk Intelligence Agent — the live risk register plus spend-concentration analysis over real PO lines. */
export function buildRiskAgentTools(orgId: string, db: TenantDb) {
  return {
    getRiskRegister: tool({
      description:
        "Returns the org's live risk register — every item computed from real records (supplier performance, delayed shipments, " +
        "stockouts, expiring certifications/permits, etc.), most severe first.",
      inputSchema: z.object({
        minLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
        limit: z.number().int().positive().max(50).default(25),
      }),
      execute: async ({ minLevel, limit }) => {
        const order = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
        const items = (await computeRiskItems(orgId))
          .filter((i) => order.indexOf(i.level) >= order.indexOf(minLevel))
          .sort((a, b) => order.indexOf(b.level) - order.indexOf(a.level))
        return { total: items.length, items: items.slice(0, limit) }
      },
    }),

    getSupplyConcentration: tool({
      description:
        "Shows how concentrated the org's purchasing is: share of PO value by supplier and by supplier country over a period, " +
        "per currency. High shares indicate single-source or single-country dependency risk.",
      inputSchema: z.object({ monthsBack: z.number().int().positive().max(36).default(12) }),
      execute: async ({ monthsBack }) => {
        const since = new Date()
        since.setMonth(since.getMonth() - monthsBack)
        const pos = await db.purchaseOrder.findMany({
          where: { createdAt: { gte: since }, status: { not: "CANCELLED" } },
          select: { currency: true, supplier: { select: { name: true, country: true } }, lines: { select: { qty: true, unitPrice: true } } },
        })

        const byCurrency = new Map<string, { total: number; suppliers: Map<string, number>; countries: Map<string, number> }>()
        for (const po of pos) {
          const value = po.lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitPrice), 0)
          const bucket = byCurrency.get(po.currency) ?? { total: 0, suppliers: new Map(), countries: new Map() }
          bucket.total += value
          bucket.suppliers.set(po.supplier.name, (bucket.suppliers.get(po.supplier.name) ?? 0) + value)
          bucket.countries.set(po.supplier.country, (bucket.countries.get(po.supplier.country) ?? 0) + value)
          byCurrency.set(po.currency, bucket)
        }

        const share = (m: Map<string, number>, total: number) =>
          [...m.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100, sharePercent: total ? Math.round((value / total) * 1000) / 10 : 0 }))

        return {
          periodStart: since.toISOString().slice(0, 10),
          purchaseOrderCount: pos.length,
          byCurrency: [...byCurrency.entries()].map(([currency, b]) => ({
            currency,
            totalValue: Math.round(b.total * 100) / 100,
            bySupplier: share(b.suppliers, b.total),
            byCountry: share(b.countries, b.total),
          })),
        }
      },
    }),
  }
}
