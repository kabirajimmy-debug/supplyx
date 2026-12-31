import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { searchTradingProfiles, searchMarketplaceListings, searchCommunityRfqs } from "@/lib/community-db"
import { listTradesForOrg } from "@/lib/trades"

/**
 * Trade Agent — the Trading Community integration explicitly deferred from
 * SupplyX AI's Phase 1. Every read here goes through the same visibility-
 * enforcing helpers (lib/community-db.ts) or participant-scoped query
 * (lib/trades.ts's listTradesForOrg) that the Trading Community UI itself
 * uses — this tool layer adds no new cross-tenant access path, it just lets
 * SupplyX AI answer questions using the exact same authorized data a user
 * could already see by clicking around the Trading Community pages.
 */
export function buildTradeAgentTools(orgId: string, db: TenantDb) {
  return {
    discoverTradingPartners: tool({
      description:
        "Searches the Trading Community for OTHER organizations' published trading profiles (companies that have " +
        "opted in to being discoverable) — for finding new suppliers/buyers/partners beyond the org's own private " +
        "supplier list. Never returns the org's own profile or any unpublished profile.",
      inputSchema: z.object({
        q: z.string().optional().describe("Free-text search over company name/tagline/capabilities"),
        country: z.string().optional(),
        companyType: z.enum(["manufacturer", "supplier", "distributor", "buyer", "logistics", "customs", "service"]).optional(),
        verifiedOnly: z.boolean().default(false),
        limit: z.number().int().positive().max(20).default(10),
      }),
      execute: async ({ q, country, companyType, verifiedOnly, limit }) => {
        const profiles = await searchTradingProfiles({ q, country, companyType, verifiedOnly, excludeOrgId: orgId, take: limit })
        return {
          companies: profiles.map((p) => ({
            orgId: p.orgId,
            displayName: p.displayName,
            tagline: p.tagline,
            companyType: p.companyType,
            countriesServed: p.countriesServed,
            tradeCapabilities: p.tradeCapabilities,
            verificationStatus: p.verificationStatus,
            country: p.org.country,
          })),
        }
      },
    }),

    searchMarketplace: tool({
      description:
        "Searches products OTHER organizations have published to the Trading Community marketplace — for sourcing " +
        "outside the org's own product/supplier catalogue. Never returns a PRIVATE-visibility listing.",
      inputSchema: z.object({
        q: z.string().optional().describe("Free-text search over product name/SKU"),
        limit: z.number().int().positive().max(20).default(10),
      }),
      execute: async ({ q, limit }) => {
        const listings = await searchMarketplaceListings({ q, excludeOrgId: orgId, take: limit })
        return {
          listings: listings.map((l) => ({
            id: l.id,
            product: l.product.name,
            sku: l.product.sku,
            supplierOrg: l.org.name,
            country: l.org.country,
            priceMin: l.priceMin,
            priceMax: l.priceMax,
            currency: l.currency,
            availableQty: l.availableQty,
          })),
        }
      },
    }),

    getOpenCommunityRfqs: tool({
      description:
        "Lists other organizations' RFQs currently open to the whole Trading Community — opportunities to submit a " +
        "cross-tenant quotation. Never returns a PRIVATE-visibility RFQ or the org's own RFQs.",
      inputSchema: z.object({
        q: z.string().optional().describe("Free-text search over RFQ title"),
        limit: z.number().int().positive().max(20).default(10),
      }),
      execute: async ({ q, limit }) => {
        const rfqs = await searchCommunityRfqs({ q, excludeOrgId: orgId, take: limit })
        return {
          rfqs: rfqs.map((r) => ({
            id: r.id,
            title: r.title,
            buyerOrg: r.org.name,
            country: r.org.country,
            lineCount: r.lines.length,
          })),
        }
      },
    }),

    getMyTrades: tool({
      description: "Lists the org's own active/past Trade Rooms (deals with other Trading Community organizations), most recently active first.",
      inputSchema: z.object({ limit: z.number().int().positive().max(20).default(10) }),
      execute: async ({ limit }) => {
        const trades = await listTradesForOrg(orgId)
        return {
          trades: trades.slice(0, limit).map((t) => ({
            id: t.id,
            tradeSeq: t.tradeSeq,
            counterpart: t.buyerOrgId === orgId ? t.sellerOrg.name : t.buyerOrg.name,
            role: t.buyerOrgId === orgId ? "buyer" : "seller",
            status: t.status,
            value: t.value,
            currency: t.currency,
            updatedAt: t.updatedAt.toISOString().slice(0, 10),
          })),
        }
      },
    }),

    proposePublishListing: tool({
      description:
        "Prepares a proposal to publish one of the org's own products to the Trading Community marketplace, making " +
        "it discoverable by other organizations. Does NOT publish anything — the user must click Confirm before it " +
        "becomes real.",
      inputSchema: z.object({
        productNameOrSku: z.string().describe("The org's own product to publish, by name or SKU (partial match ok)"),
        visibility: z.enum(["COMMUNITY", "SELECTED_PARTNERS"]).default("COMMUNITY"),
        priceMin: z.number().nonnegative().optional(),
        priceMax: z.number().nonnegative().optional(),
        currency: z.string().default("USD"),
      }),
      execute: async ({ productNameOrSku, visibility, priceMin, priceMax, currency }) => {
        const product = await db.product.findFirst({
          where: { OR: [{ name: { contains: productNameOrSku, mode: "insensitive" } }, { sku: { contains: productNameOrSku, mode: "insensitive" } }] },
          select: { id: true, name: true, sku: true },
        })
        if (!product) return { error: `No product found matching "${productNameOrSku}"` }

        return {
          proposal: {
            type: "publishListing" as const,
            summary: `Publish "${product.name}" (${product.sku}) to the Trading Community marketplace (${visibility.toLowerCase().replace("_", " ")})`,
            payload: {
              productId: product.id,
              visibility,
              priceMin: priceMin ?? null,
              priceMax: priceMax ?? null,
              currency,
              availableQty: null,
              imageUrls: [],
            },
          },
        }
      },
    }),
  }
}
