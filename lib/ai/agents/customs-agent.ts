import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { searchUsitcHtsCodes } from "@/lib/hs-code-lookup"

/** International Trade & Customs Agent — official USITC HTS lookups plus the org's own HS library and customs declarations. */
export function buildCustomsAgentTools(orgId: string, db: TenantDb) {
  return {
    lookupHsCode: tool({
      description:
        "Searches the official US International Trade Commission Harmonized Tariff Schedule (live, hts.usitc.gov) by product description " +
        "or code. The first 6 digits are the international HS code; duty rates shown are US rates — reference only for other countries.",
      inputSchema: z.object({ query: z.string().min(2), limit: z.number().int().positive().max(15).default(8) }),
      execute: async ({ query, limit }) => {
        const results = await searchUsitcHtsCodes(orgId, query, limit)
        return { source: "USITC Harmonized Tariff Schedule (hts.usitc.gov)", results }
      },
    }),

    getMyHsCodes: tool({
      description: "The org's own saved HS code library (codes it has classified its products under, with its own duty/VAT rates).",
      inputSchema: z.object({ query: z.string().optional() }),
      execute: async ({ query }) => {
        const codes = await db.hsCode.findMany({
          where: query ? { OR: [{ code: { contains: query } }, { description: { contains: query, mode: "insensitive" } }] } : {},
          take: 30,
        })
        return { codes }
      },
    }),

    getCustomsDeclarations: tool({
      description: "Current-version customs declarations, optionally filtered by status, newest first — including any on hold.",
      inputSchema: z.object({ status: z.string().optional(), limit: z.number().int().positive().max(50).default(20) }),
      execute: async ({ status, limit }) => {
        const declarations = await db.customsDeclaration.findMany({
          where: { isCurrentVersion: true, ...(status ? { status } : {}) },
          orderBy: { createdAt: "desc" },
          take: limit,
          select: { id: true, declarationNumber: true, declarationType: true, status: true, onHold: true, createdAt: true },
        })
        return { declarations }
      },
    }),
  }
}
