import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { requireAgentSession } from "@/lib/ai/agent-auth"
import { locateSuppliers, SUPPLIER_LOCATION_SELECT } from "@/lib/supplier-location"

const querySchema = z.object({
  q: z.string().optional(),
  country: z.string().optional(),
  type: z.enum(["MANUFACTURER", "DISTRIBUTOR", "WHOLESALER", "SERVICE_PROVIDER", "UNKNOWN"]).optional(),
  verification: z.enum(["UNVERIFIED", "VERIFIED", "REJECTED"]).optional(),
})

/**
 * Global Sourcing Map data: this org's discovered suppliers (Supplier
 * Intelligence) plus, as a separate layer, ALL of its own existing suppliers,
 * placed from the position stored on each supplier (geocoded from its
 * address + country — see lib/supplier-location.ts) and falling back to a country-level position when there
 * is no usable address. Never another org's data.
 */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireAgentSession()
  const { q, country, type, verification } = querySchema.parse(Object.fromEntries(request.nextUrl.searchParams))
  const db = tenantDb(orgId)

  const [records, suppliers, countries] = await Promise.all([
    db.supplierIntelligenceRecord.findMany({
      where: {
        ...(country ? { country } : {}),
        ...(type ? { supplierType: type } : {}),
        ...(verification ? { verificationStatus: verification } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { capabilities: { contains: q, mode: "insensitive" } },
                { productCategories: { has: q } },
                { city: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { investigatedAt: "desc" },
      take: 500,
      include: { verifiedBy: { select: { name: true } }, assignment: { select: { id: true, title: true } } },
    }),
    db.supplier.findMany({
      where: country ? { country } : {},
      select: { ...SUPPLIER_LOCATION_SELECT, name: true, status: true, qualityScore: true, deliveryScore: true, riskScore: true },
    }),
    db.supplierIntelligenceRecord.findMany({ distinct: ["country"], select: { country: true }, orderBy: { country: "asc" } }),
  ])

  const located = await locateSuppliers(suppliers)
  const ownSuppliers = suppliers
    .map(({ id, name, country, address, status, qualityScore, deliveryScore, riskScore }) => {
      const geo = located.get(id)
      return geo ? { id, name, country, address, status, qualityScore, deliveryScore, riskScore, latitude: geo.latitude, longitude: geo.longitude, locationPrecision: geo.precision } : null
    })
    .filter((s): s is NonNullable<typeof s> => !!s)

  return NextResponse.json({ records, ownSuppliers, ownSupplierTotal: suppliers.length, countries: countries.map((c) => c.country) })
})
