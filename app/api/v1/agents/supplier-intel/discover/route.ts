import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireAgentSession } from "@/lib/ai/agent-auth"
import { PlacesError, PROVIDER_LABELS, searchPlaces } from "@/lib/places"

const bodySchema = z.object({
  query: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80).optional(),
  limit: z.number().int().min(1).max(40).default(20),
})

const keyOf = (name: string, country: string) => `${name.toLowerCase()}|${country.toLowerCase()}`

/**
 * Direct supplier discovery from mapping data (Google Places / OpenStreetMap)
 * — no LLM call at all. Each listing found is saved as an UNVERIFIED
 * Supplier Intelligence record with the map listing as its source and its
 * exact coordinates, so it appears on the Global Sourcing Map immediately.
 */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireAgentSession()
  const input = bodySchema.parse(await request.json())
  const db = tenantDb(orgId)
  const where = [input.city, input.country].filter(Boolean).join(", ")

  let found
  try {
    found = await searchPlaces({ ...input, city: input.city || null })
  } catch (error) {
    if (error instanceof PlacesError) return NextResponse.json({ error: error.message }, { status: 502 })
    throw error
  }
  const { provider, places } = found
  const label = PROVIDER_LABELS[provider]

  // One record per name+country (the table's unique key) — keep the first listing for each.
  const unique = [...new Map(places.map((p) => [keyOf(p.name, p.country), p])).values()]
  const existing = unique.length
    ? await db.supplierIntelligenceRecord.findMany({ where: { name: { in: unique.map((p) => p.name) } }, select: { name: true, country: true } })
    : []
  const existingKeys = new Set(existing.map((e) => keyOf(e.name, e.country)))
  const fresh = unique.filter((p) => !existingKeys.has(keyOf(p.name, p.country)))

  if (fresh.length) {
    await db.supplierIntelligenceRecord.createMany({
      skipDuplicates: true,
      data: fresh.map((p) => ({
        orgId,
        name: p.name,
        supplierType: p.supplierType,
        country: p.country,
        city: p.city,
        address: p.address,
        website: p.website,
        email: p.email,
        phone: p.phone,
        productCategories: p.keywordMatch ? [input.query, ...p.categories] : p.categories,
        capabilities: `${label} listing found by searching "${input.query}" in ${where}.${p.keywordMatch ? "" : " The listing itself does not mention the search term."}`,
        latitude: p.latitude,
        longitude: p.longitude,
        locationPrecision: "address",
        sourceUrls: [p.sourceUrl],
        missingInformation: [
          "Product range, prices, MOQ, lead time and certifications — a map listing doesn't state these",
          ...(p.keywordMatch ? [] : [`Whether this company actually supplies "${input.query}"`]),
          ...(p.website || p.phone || p.email ? [] : ["Contact details"]),
        ],
      })),
    })
    await logAudit({
      orgId,
      userId: user.id,
      action: "supplier_intel_map_discovery",
      entityType: "SupplierIntelligenceRecord",
      entityId: "batch",
      after: { provider, query: input.query, country: input.country, city: input.city ?? null, created: fresh.length },
    })
  }

  return NextResponse.json({
    provider,
    providerLabel: label,
    found: unique.length,
    created: fresh.length,
    alreadyKnown: unique.length - fresh.length,
    keywordMatched: unique.filter((p) => p.keywordMatch).length,
  })
})
