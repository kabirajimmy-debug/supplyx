import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"

const round = (n: number) => Math.round(n * 100) / 100

/** Supply Chain Finance Agent — payables exposure, freight spend and spend by supplier, always grouped per currency (no FX conversion). */
export function buildFinanceAgentTools(db: TenantDb) {
  return {
    getPayablesExposure: tool({
      description: "Unpaid supplier invoices (PENDING/MATCHED/MISMATCHED) totalled per currency, with overdue amounts and the largest open invoices.",
      inputSchema: z.object({}),
      execute: async () => {
        const now = new Date()
        const invoices = await db.supplierInvoice.findMany({
          where: { status: { not: "PAID" } },
          select: { invoiceNumber: true, amount: true, currency: true, status: true, dueDate: true, supplier: { select: { name: true } } },
        })
        const totals = new Map<string, { open: number; overdue: number; count: number }>()
        for (const inv of invoices) {
          const t = totals.get(inv.currency) ?? { open: 0, overdue: 0, count: 0 }
          t.open += Number(inv.amount)
          t.count += 1
          if (inv.dueDate && inv.dueDate < now) t.overdue += Number(inv.amount)
          totals.set(inv.currency, t)
        }
        return {
          byCurrency: [...totals.entries()].map(([currency, t]) => ({ currency, openAmount: round(t.open), overdueAmount: round(t.overdue), invoiceCount: t.count })),
          largestOpen: invoices
            .sort((a, b) => Number(b.amount) - Number(a.amount))
            .slice(0, 10)
            .map((i) => ({ ...i, amount: Number(i.amount), isOverdue: !!i.dueDate && i.dueDate < now })),
        }
      },
    }),

    getFreightCostSummary: tool({
      description: "Recorded shipment costs (freight, insurance, duty, tax, handling) over a period, per currency, by cost type and by transport mode.",
      inputSchema: z.object({ monthsBack: z.number().int().positive().max(36).default(3) }),
      execute: async ({ monthsBack }) => {
        const since = new Date()
        since.setMonth(since.getMonth() - monthsBack)
        const shipments = await db.shipment.findMany({
          where: { createdAt: { gte: since } },
          select: { mode: true, freightCosts: { select: { type: true, amount: true, currency: true } } },
        })
        const rows = new Map<string, number>()
        for (const s of shipments) {
          for (const c of s.freightCosts) {
            const key = `${c.currency}|${c.type}|${s.mode}`
            rows.set(key, (rows.get(key) ?? 0) + Number(c.amount))
          }
        }
        return {
          periodStart: since.toISOString().slice(0, 10),
          shipmentCount: shipments.length,
          costs: [...rows.entries()].map(([key, amount]) => {
            const [currency, type, mode] = key.split("|")
            return { currency, type, mode, amount: round(amount) }
          }),
        }
      },
    }),

    getSpendBySupplier: tool({
      description: "Purchase-order value by supplier over a period, per currency, highest first.",
      inputSchema: z.object({ monthsBack: z.number().int().positive().max(36).default(12), limit: z.number().int().positive().max(50).default(15) }),
      execute: async ({ monthsBack, limit }) => {
        const since = new Date()
        since.setMonth(since.getMonth() - monthsBack)
        const pos = await db.purchaseOrder.findMany({
          where: { createdAt: { gte: since }, status: { not: "CANCELLED" } },
          select: { currency: true, supplier: { select: { name: true } }, lines: { select: { qty: true, unitPrice: true } } },
        })
        const totals = new Map<string, { value: number; orders: number }>()
        for (const po of pos) {
          const key = `${po.currency}|${po.supplier.name}`
          const t = totals.get(key) ?? { value: 0, orders: 0 }
          t.value += po.lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitPrice), 0)
          t.orders += 1
          totals.set(key, t)
        }
        return {
          periodStart: since.toISOString().slice(0, 10),
          suppliers: [...totals.entries()]
            .map(([key, t]) => {
              const [currency, supplier] = key.split("|")
              return { supplier, currency, value: round(t.value), purchaseOrders: t.orders }
            })
            .sort((a, b) => b.value - a.value)
            .slice(0, limit),
        }
      },
    }),
  }
}
