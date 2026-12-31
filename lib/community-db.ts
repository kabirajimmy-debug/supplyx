import { prisma } from "@/lib/prisma"

/**
 * Read-only cross-tenant access to rows an organization has explicitly
 * published to the Trading Community. `tenantDb(orgId)` (lib/tenant-db.ts)
 * can only ever express "rows belonging to my own org" — it has no way to
 * express "rows other orgs chose to publish." This module is the
 * deliberately narrow counterpart: every function here hardcodes its own
 * visibility/publication filter directly in the query (never merged from a
 * caller-supplied `where`), so it is structurally impossible to call one of
 * these and get back a PRIVATE row. Nothing here writes — publishing,
 * unpublishing, and editing a TradingProfile/MarketplaceListing always goes
 * through tenantDb(orgId) in the owning org's own routes.
 */

export interface TradingProfileSearchFilters {
  q?: string
  country?: string
  companyType?: string
  verifiedOnly?: boolean
  excludeOrgId?: string
  take?: number
  skip?: number
}

const publishedTradingProfileInclude = {
  org: { select: { id: true, name: true, country: true } },
} as const

export function searchTradingProfiles(filters: TradingProfileSearchFilters = {}) {
  const { q, country, companyType, verifiedOnly, excludeOrgId, take = 25, skip = 0 } = filters

  return prisma.tradingProfile.findMany({
    where: {
      isPublished: true,
      ...(verifiedOnly ? { verificationStatus: "VERIFIED" as const } : {}),
      ...(companyType ? { companyType } : {}),
      ...(country ? { countriesServed: { has: country } } : {}),
      ...(excludeOrgId ? { orgId: { not: excludeOrgId } } : {}),
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: "insensitive" as const } },
              { tagline: { contains: q, mode: "insensitive" as const } },
              { tradeCapabilities: { has: q } },
            ],
          }
        : {}),
    },
    include: publishedTradingProfileInclude,
    orderBy: { verifiedAt: "desc" },
    take,
    skip,
  })
}

export function getPublishedTradingProfile(orgId: string) {
  return prisma.tradingProfile.findFirst({
    where: { orgId, isPublished: true },
    include: publishedTradingProfileInclude,
  })
}

export interface MarketplaceListingSearchFilters {
  q?: string
  excludeOrgId?: string
  take?: number
  skip?: number
}

const communityListingInclude = {
  product: { select: { id: true, name: true, sku: true, description: true, uom: true, hsCode: true, countryOfOrigin: true } },
  org: { select: { id: true, name: true, country: true } },
} as const

export function searchMarketplaceListings(filters: MarketplaceListingSearchFilters = {}) {
  const { q, excludeOrgId, take = 25, skip = 0 } = filters

  return prisma.marketplaceListing.findMany({
    where: {
      visibility: { not: "PRIVATE" as const },
      publishedAt: { not: null },
      ...(excludeOrgId ? { orgId: { not: excludeOrgId } } : {}),
      ...(q
        ? {
            product: {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { sku: { contains: q, mode: "insensitive" as const } },
              ],
            },
          }
        : {}),
    },
    include: communityListingInclude,
    orderBy: { publishedAt: "desc" },
    take,
    skip,
  })
}

export function getCommunityListing(id: string) {
  return prisma.marketplaceListing.findFirst({
    where: { id, visibility: { not: "PRIVATE" as const } },
    include: communityListingInclude,
  })
}

export interface CommunityRfqFilters {
  q?: string
  excludeOrgId?: string
  take?: number
  skip?: number
}

const communityRfqInclude = {
  org: { select: { id: true, name: true, country: true } },
  lines: { select: { id: true, description: true, qty: true, uom: true } },
} as const

export function searchCommunityRfqs(filters: CommunityRfqFilters = {}) {
  const { q, excludeOrgId, take = 25, skip = 0 } = filters

  return prisma.rFQ.findMany({
    where: {
      visibility: { not: "PRIVATE" as const },
      status: "OPEN",
      ...(excludeOrgId ? { orgId: { not: excludeOrgId } } : {}),
      ...(q ? { title: { contains: q, mode: "insensitive" as const } } : {}),
    },
    include: communityRfqInclude,
    orderBy: { createdAt: "desc" },
    take,
    skip,
  })
}

export function getCommunityRfq(id: string) {
  return prisma.rFQ.findFirst({
    where: { id, visibility: { not: "PRIVATE" as const } },
    include: communityRfqInclude,
  })
}
