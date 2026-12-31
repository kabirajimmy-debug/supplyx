import { tenantDb } from "@/lib/tenant-db"

export interface ProductEnrichmentCandidate {
  hsCode?: string | null
  countryOfOrigin?: string | null
  weightKg?: number | null
  uom?: string | null
}

/**
 * Fills gaps on a Product's master data from a line item that referenced it
 * (a shipment cargo line, a customs declaration line, ...) — the mechanism
 * behind "fill it once, it's auto-filled everywhere else next time." Only
 * ever fills a field that is currently null/empty on the Product; it never
 * overwrites an existing value, so a one-off typo on a single shipment can
 * never silently clobber curated master data. No-ops (zero writes) if there
 * is nothing to fill, which is the common case once a product has been
 * enriched once.
 */
export async function enrichProductFromLine(orgId: string, productId: string, candidate: ProductEnrichmentCandidate): Promise<void> {
  const db = tenantDb(orgId)
  const product = await db.product.findUnique({
    where: { id: productId },
    select: { hsCode: true, countryOfOrigin: true, weightKg: true, uom: true },
  })
  if (!product) return

  const data: Record<string, unknown> = {}
  if (!product.hsCode && candidate.hsCode) data.hsCode = candidate.hsCode
  if (!product.countryOfOrigin && candidate.countryOfOrigin) data.countryOfOrigin = candidate.countryOfOrigin
  if (product.weightKg == null && candidate.weightKg != null && candidate.weightKg > 0) data.weightKg = candidate.weightKg
  if ((!product.uom || product.uom === "EA") && candidate.uom && candidate.uom !== "EA") data.uom = candidate.uom

  if (Object.keys(data).length === 0) return
  await db.product.update({ where: { id: productId }, data })
}
