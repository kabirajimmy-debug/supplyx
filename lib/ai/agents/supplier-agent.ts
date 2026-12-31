import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { computeSupplierScore } from "@/lib/ai/supplier-scoring"

/** Supplier Intelligence Agent — read-only tools over the org's own private Supplier data. */
export function buildSupplierAgentTools(db: TenantDb) {
  return {
    getUnderperformingSuppliers: tool({
      description: "Lists active suppliers with low quality or delivery scores, worst first.",
      inputSchema: z.object({
        maxScore: z.number().min(0).max(100).default(60).describe("Suppliers at or below this quality/delivery score are considered underperforming"),
        limit: z.number().int().positive().max(20).default(10),
      }),
      execute: async ({ maxScore, limit }) => {
        const suppliers = await db.supplier.findMany({
          where: { status: "ACTIVE", OR: [{ qualityScore: { lte: maxScore } }, { deliveryScore: { lte: maxScore } }] },
          orderBy: [{ qualityScore: "asc" }],
          take: limit,
          select: { id: true, name: true, country: true, qualityScore: true, deliveryScore: true, riskScore: true },
        })
        return { suppliers }
      },
    }),

    scoreSuppliers: tool({
      description:
        "Computes an explainable weighted score (0-100) for one or more of the org's own suppliers, using the " +
        "Supplier Scoring Engine over their real quality/delivery/risk metrics — never guessed. Returns the score " +
        "plus a factor-by-factor breakdown so the reasoning is visible.",
      inputSchema: z.object({
        nameContains: z.string().optional().describe("Filter to suppliers whose name contains this text; omit to score all active suppliers"),
        limit: z.number().int().positive().max(20).default(10),
      }),
      execute: async ({ nameContains, limit }) => {
        const suppliers = await db.supplier.findMany({
          where: { status: "ACTIVE", ...(nameContains ? { name: { contains: nameContains, mode: "insensitive" } } : {}) },
          take: limit,
          select: { id: true, name: true, country: true, qualityScore: true, deliveryScore: true, riskScore: true },
        })
        if (suppliers.length === 0) return { found: false }

        const scored = suppliers
          .map((s) => ({ ...s, ...computeSupplierScore(s) }))
          .sort((a, b) => b.score - a.score)

        return { found: true, suppliers: scored }
      },
    }),

    searchMySuppliers: tool({
      description:
        "Searches the org's own supplier records (its real trading partners) by name, country or the products they supply — use this " +
        "before recommending new suppliers, to compare against or avoid duplicating the existing supplier base.",
      inputSchema: z.object({
        query: z.string().optional().describe("Matches supplier name or a product name it supplies"),
        country: z.string().optional(),
        limit: z.number().int().positive().max(30).default(15),
      }),
      execute: async ({ query, country, limit }) => {
        const suppliers = await db.supplier.findMany({
          where: {
            ...(country ? { country: { equals: country, mode: "insensitive" } } : {}),
            ...(query
              ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { products: { some: { name: { contains: query, mode: "insensitive" } } } }] }
              : {}),
          },
          take: limit,
          select: {
            id: true,
            name: true,
            country: true,
            status: true,
            website: true,
            moq: true,
            leadTimeDays: true,
            currency: true,
            qualityScore: true,
            deliveryScore: true,
            riskScore: true,
            linkedOrgId: true,
            certifications: { select: { name: true, expiryDate: true } },
            products: { select: { name: true }, take: 10 },
          },
        })
        return { suppliers }
      },
    }),
  }
}
