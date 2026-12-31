import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { locateSuppliers, SUPPLIER_LOCATION_SELECT, type SupplierLocation } from "@/lib/supplier-location"

export interface ProductSupplierMatch {
  id: string
  name: string
  country: string
  lat: number
  lng: number
  approximate: boolean
  status: string
  qualityScore: number
  deliveryScore: number
  riskScore: number
  isLocal: boolean
  matchType: "confirmed" | "category"
  matchedProducts: string[]
  href: string
}

function normalizeCountry(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase()
}

/**
 * "Which suppliers could supply this product?" — real data only, honestly
 * scoped to what the schema actually models. Product.supplierId is a single
 * optional FK (no many-to-many supplier/product relationship exists), so:
 *
 * - "confirmed" matches = suppliers whose own product row's name/SKU matched
 *   the search directly.
 * - "category" matches = suppliers who supply a *different* product in the
 *   same product category as a confirmed match — the only structural proxy
 *   this schema has for "could plausibly supply something similar." Never
 *   presented as more certain than that; the UI must label the distinction.
 *
 * "Local" vs "international" is a plain country-string comparison against
 * the requesting org's own Organization.country.
 */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId, org } = await requireApiSession()
  const db = tenantDb(orgId)

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? ""
  if (q.length < 2) return NextResponse.json({ query: q, suppliers: [], matchedProductCount: 0, localCount: 0, internationalCount: 0 })

  const matchedProducts = await db.product.findMany({
    where: { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] },
    select: {
      id: true,
      name: true,
      categoryId: true,
      supplier: { select: { ...SUPPLIER_LOCATION_SELECT, name: true, status: true, qualityScore: true, deliveryScore: true, riskScore: true } },
    },
    take: 100,
  })

  const categoryIds = [...new Set(matchedProducts.map((p) => p.categoryId).filter((id): id is string => !!id))]

  const supplierEntries = new Map<string, ProductSupplierMatch>()

  function addSupplier(
    supplier: { id: string; name: string; country: string; status: string; qualityScore: number; deliveryScore: number; riskScore: number },
    matchType: "confirmed" | "category",
    productName: string,
    locations: Map<string, SupplierLocation>
  ) {
    const location = locations.get(supplier.id)
    if (!location) return // same discipline as the base map: no invented coordinates

    const existing = supplierEntries.get(supplier.id)
    if (existing) {
      if (matchType === "confirmed") existing.matchType = "confirmed"
      if (!existing.matchedProducts.includes(productName)) existing.matchedProducts.push(productName)
      return
    }

    supplierEntries.set(supplier.id, {
      id: supplier.id,
      name: supplier.name,
      country: supplier.country,
      lat: location.latitude,
      lng: location.longitude,
      approximate: location.precision !== "address",
      status: supplier.status,
      qualityScore: supplier.qualityScore,
      deliveryScore: supplier.deliveryScore,
      riskScore: supplier.riskScore,
      isLocal: normalizeCountry(supplier.country) === normalizeCountry(org.country) && !!org.country,
      matchType,
      matchedProducts: [productName],
      href: `/dashboard/suppliers/${supplier.id}`,
    })
  }

  const categoryProducts = categoryIds.length
    ? await db.product.findMany({
      where: { categoryId: { in: categoryIds }, supplierId: { not: null } },
      select: {
        name: true,
        supplier: { select: { ...SUPPLIER_LOCATION_SELECT, name: true, status: true, qualityScore: true, deliveryScore: true, riskScore: true } },
      },
        take: 200,
      })
    : []

  // Same stored positions as the base map, so a search highlight lands on the supplier's own pin.
  const involved = new Map([...matchedProducts, ...categoryProducts].flatMap((p) => (p.supplier ? [[p.supplier.id, p.supplier] as const] : [])))
  const locations = await locateSuppliers([...involved.values()])

  for (const p of matchedProducts) {
    if (p.supplier) addSupplier(p.supplier, "confirmed", p.name, locations)
  }
  for (const p of categoryProducts) {
    if (p.supplier && !supplierEntries.has(p.supplier.id)) addSupplier(p.supplier, "category", p.name, locations)
  }

  const suppliers = [...supplierEntries.values()].sort((a, b) => {
    if (a.matchType !== b.matchType) return a.matchType === "confirmed" ? -1 : 1
    if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1
    return b.qualityScore - a.qualityScore
  })

  return NextResponse.json({
    query: q,
    matchedProductCount: matchedProducts.length,
    suppliers,
    localCount: suppliers.filter((s) => s.isLocal).length,
    internationalCount: suppliers.filter((s) => !s.isLocal).length,
  })
})
