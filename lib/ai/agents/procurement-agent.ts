import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"

const OPEN_PO_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "PARTIALLY_RECEIVED"] as const
const COMMITTED_PO_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"] as const

/** Procurement Agent — requisitions, RFQs, purchase orders, and spend, plus the one write-capable proposal (createRequisition). */
export function buildProcurementAgentTools(db: TenantDb) {
  return {
    getDelayedPOs: tool({
      description: "Lists purchase orders that are still open (not received/closed/cancelled) and older than a given age in days.",
      inputSchema: z.object({
        minAgeDays: z.number().int().positive().default(14),
        limit: z.number().int().positive().max(20).default(10),
      }),
      execute: async ({ minAgeDays, limit }) => {
        const cutoff = new Date(Date.now() - minAgeDays * 86_400_000)
        const pos = await db.purchaseOrder.findMany({
          where: { status: { in: [...OPEN_PO_STATUSES] }, createdAt: { lte: cutoff } },
          orderBy: { createdAt: "asc" },
          take: limit,
          include: { supplier: { select: { name: true } } },
        })
        return {
          purchaseOrders: pos.map((po) => ({
            poNumber: po.poNumber,
            supplier: po.supplier.name,
            status: po.status,
            createdAt: po.createdAt.toISOString().slice(0, 10),
            ageDays: Math.floor((Date.now() - po.createdAt.getTime()) / 86_400_000),
          })),
        }
      },
    }),

    getLowestLandedCostSupplierForRfq: tool({
      description: "Given an RFQ title (partial match ok), finds the submitted quotation with the lowest landed cost (line total + freight + duty).",
      inputSchema: z.object({ rfqTitleContains: z.string().describe("Part of the RFQ title to search for") }),
      execute: async ({ rfqTitleContains }) => {
        const rfq = await db.rFQ.findFirst({
          where: { title: { contains: rfqTitleContains, mode: "insensitive" } },
          include: {
            quotations: {
              where: { status: "SUBMITTED" },
              include: { supplier: { select: { name: true } }, lines: { include: { rfqLine: true } } },
            },
          },
        })
        if (!rfq) return { found: false }

        const ranked = rfq.quotations
          .map((q) => {
            const linesTotal = q.lines.reduce((sum, l) => sum + Number(l.unitPrice) * Number(l.rfqLine.qty), 0)
            const landedCost = linesTotal + Number(q.freightCost ?? 0) + Number(q.dutyCost ?? 0)
            return { supplier: q.supplier.name, currency: q.currency, landedCost }
          })
          .sort((a, b) => a.landedCost - b.landedCost)

        return { found: true, rfqTitle: rfq.title, ranked }
      },
    }),

    getYtdSpendByCategory: tool({
      description: "Year-to-date committed procurement spend, broken down by product category.",
      inputSchema: z.object({}),
      execute: async () => {
        const yearStart = new Date(new Date().getFullYear(), 0, 1)
        const pos = await db.purchaseOrder.findMany({
          where: { status: { in: [...COMMITTED_PO_STATUSES] }, createdAt: { gte: yearStart } },
          include: { lines: { include: { product: { select: { category: { select: { name: true } } } } } } },
        })

        const byCategory = new Map<string, number>()
        for (const po of pos) {
          for (const line of po.lines) {
            const category = line.product?.category?.name ?? "Uncategorized"
            const amount = Number(line.qty) * Number(line.unitPrice)
            byCategory.set(category, (byCategory.get(category) ?? 0) + amount)
          }
        }

        return { categories: [...byCategory.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount) }
      },
    }),

    proposeCreateRequisition: tool({
      description:
        "Prepares a draft requisition proposal for the user to review and confirm in the UI. Does NOT create " +
        "anything — the user must click Confirm before it becomes real.",
      inputSchema: z.object({
        department: z.string().optional(),
        justification: z.string().optional(),
        lines: z
          .array(
            z.object({
              productId: z.string().optional().describe("Real product id if this matches a known product, otherwise omit"),
              description: z.string(),
              qty: z.number().positive(),
              uom: z.string().default("EA"),
              targetPrice: z.number().nonnegative().optional(),
            })
          )
          .min(1),
      }),
      execute: async (input) => {
        if (input.lines.some((l) => l.productId)) {
          const ids = input.lines.map((l) => l.productId).filter((id): id is string => !!id)
          const found = await db.product.findMany({ where: { id: { in: ids } }, select: { id: true } })
          const validIds = new Set(found.map((p) => p.id))
          input.lines = input.lines.map((l) => (l.productId && !validIds.has(l.productId) ? { ...l, productId: undefined } : l))
        }
        return {
          proposal: {
            type: "createRequisition" as const,
            summary: `Create a requisition with ${input.lines.length} line(s): ${input.lines.map((l) => `${l.qty} ${l.uom} ${l.description}`).join(", ")}`,
            payload: { department: input.department, currency: "USD", justification: input.justification, lines: input.lines },
          },
        }
      },
    }),
  }
}
