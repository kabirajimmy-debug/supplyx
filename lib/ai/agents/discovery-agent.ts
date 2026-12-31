import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"
import { geocodeLocation } from "@/lib/geocoding"
import { PlacesError, placesProviders, searchPlaces } from "@/lib/places"

export interface DiscoveryRunContext {
  orgId: string
  assignmentId: string | null
  /** Ids of intelligence records written during this run — cross-checked against retrieved web sources once the run ends (lib/ai/agent-runtime.ts). */
  touchedIntelIds: Set<string>
}

const SUPPLIER_TYPES = ["MANUFACTURER", "DISTRIBUTOR", "WHOLESALER", "SERVICE_PROVIDER", "UNKNOWN"] as const

/** Global Supplier Discovery & Sourcing Agent — records and recalls externally-discovered suppliers (SupplierIntelligenceRecord), never the org's private Supplier table. */
export function buildDiscoveryAgentTools(db: TenantDb, ctx: DiscoveryRunContext) {
  return {
    ...(placesProviders().active
      ? {
          searchBusinessDirectory: tool({
            description:
              "Searches mapping data (Google Maps / OpenStreetMap business listings) for companies matching a product or industry keyword in a country or city. " +
              "ALWAYS use this FIRST to find candidate suppliers — it is fast and returns real listings with exact coordinates, address, website and phone. " +
              "Only use web_search afterwards, sparingly, to fill gaps (products, certifications) for the strongest few candidates. " +
              "When you record a listing, pass its sourceUrl in sourceUrls and its latitude/longitude unchanged. " +
              "keywordMatch=false means the listing does not itself mention the keyword — say so rather than assuming it supplies the product.",
            inputSchema: z.object({
              query: z.string().min(2).describe("Product or industry keyword, e.g. 'electric motor manufacturer'"),
              country: z.string().min(2).describe("Full English country name"),
              city: z.string().optional(),
              limit: z.number().int().positive().max(30).default(15),
            }),
            execute: async (input) => {
              try {
                return await searchPlaces(input)
              } catch (error) {
                if (error instanceof PlacesError) return { error: error.message, places: [] }
                throw error
              }
            },
          }),
        }
      : {}),
    recordDiscoveredSupplier: tool({
      description:
        "Saves a supplier you found through web research to the org's Supplier Intelligence records and the Global Sourcing Map. " +
        "Only call this for a real company that a web page you actually retrieved describes. Every field other than name/country/sourceUrls " +
        "is optional: leave it out when no source states it — never estimate prices, MOQs, certifications or addresses. List what you " +
        "could not find in missingInformation. Calling it again for the same name+country updates that record.",
      inputSchema: z.object({
        name: z.string().min(2),
        supplierType: z.enum(SUPPLIER_TYPES),
        country: z.string().min(2).describe("Full English country name, e.g. 'China'"),
        city: z.string().optional(),
        address: z.string().optional().describe("Only a street address stated by a source"),
        latitude: z.number().min(-90).max(90).optional().describe("Only the exact value returned by searchBusinessDirectory for this listing — never estimate"),
        longitude: z.number().min(-180).max(180).optional().describe("Only the exact value returned by searchBusinessDirectory for this listing — never estimate"),
        website: z.string().url().optional(),
        email: z.string().email().optional().describe("Only a published contact email"),
        phone: z.string().optional(),
        productCategories: z.array(z.string()).default([]),
        capabilities: z.string().optional(),
        certifications: z.array(z.string()).default([]).describe("Certifications the source claims, e.g. 'ISO 9001'"),
        indicativePrice: z.string().optional().describe("Only if a source states a price, with currency and unit"),
        moq: z.string().optional(),
        leadTime: z.string().optional(),
        productionCapacity: z.string().optional(),
        sourceUrls: z.array(z.string().url()).min(1).describe("URLs of the retrieved pages that state these facts"),
        missingInformation: z.array(z.string()).default([]),
        riskNotes: z.string().optional().describe("Credibility or country risks you observed, with reasons"),
      }),
      execute: async (input) => {
        const geo =
          input.latitude != null && input.longitude != null
            ? { latitude: input.latitude, longitude: input.longitude, precision: "address" as const }
            : await geocodeLocation({ address: input.address, city: input.city, country: input.country })
        const data = {
          supplierType: input.supplierType,
          city: input.city ?? null,
          address: input.address ?? null,
          website: input.website ?? null,
          email: input.email ?? null,
          phone: input.phone ?? null,
          productCategories: input.productCategories,
          capabilities: input.capabilities ?? null,
          certifications: input.certifications,
          indicativePrice: input.indicativePrice ?? null,
          moq: input.moq ?? null,
          leadTime: input.leadTime ?? null,
          productionCapacity: input.productionCapacity ?? null,
          latitude: geo?.latitude ?? null,
          longitude: geo?.longitude ?? null,
          locationPrecision: geo?.precision ?? "country",
          missingInformation: input.missingInformation,
          riskNotes: input.riskNotes ?? null,
          investigatedAt: new Date(),
        }

        const existing = await db.supplierIntelligenceRecord.findFirst({ where: { name: input.name, country: input.country } })
        const record = existing
          ? await db.supplierIntelligenceRecord.update({
              where: { id: existing.id },
              data: { ...data, sourceUrls: Array.from(new Set([...existing.sourceUrls, ...input.sourceUrls])) },
            })
          : await db.supplierIntelligenceRecord.create({
              data: { ...data, orgId: ctx.orgId, assignmentId: ctx.assignmentId, name: input.name, country: input.country, sourceUrls: input.sourceUrls },
            })

        ctx.touchedIntelIds.add(record.id)
        return {
          id: record.id,
          saved: existing ? "updated" : "created",
          locationPrecision: record.locationPrecision,
          verificationStatus: record.verificationStatus,
        }
      },
    }),

    listSupplierIntelligence: tool({
      description:
        "Lists suppliers already discovered in earlier research for this org (Supplier Intelligence records), so you build on prior work " +
        "instead of repeating it. VERIFIED means a person in the org confirmed it; UNVERIFIED means sourced but unconfirmed.",
      inputSchema: z.object({
        query: z.string().optional().describe("Matches name, capabilities or product category"),
        country: z.string().optional(),
        limit: z.number().int().positive().max(50).default(20),
      }),
      execute: async ({ query, country, limit }) => {
        const records = await db.supplierIntelligenceRecord.findMany({
          where: {
            ...(country ? { country: { equals: country, mode: "insensitive" } } : {}),
            ...(query
              ? {
                  OR: [
                    { name: { contains: query, mode: "insensitive" } },
                    { capabilities: { contains: query, mode: "insensitive" } },
                    { productCategories: { has: query } },
                  ],
                }
              : {}),
            verificationStatus: { not: "REJECTED" },
          },
          orderBy: { investigatedAt: "desc" },
          take: limit,
          select: {
            id: true,
            name: true,
            supplierType: true,
            country: true,
            city: true,
            website: true,
            productCategories: true,
            certifications: true,
            indicativePrice: true,
            moq: true,
            leadTime: true,
            verificationStatus: true,
            convertedSupplierId: true,
            investigatedAt: true,
          },
        })
        return { records }
      },
    }),
  }
}
