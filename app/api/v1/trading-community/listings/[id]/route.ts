import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { marketplaceListingSchema } from "@/lib/validations/trading-community"

type Params = { params: Promise<{ id: string }> }

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = marketplaceListingSchema.partial().parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.marketplaceListing.findUnique({ where: { id } })
  if (!before) throw new ApiAuthError("Listing not found", 404)

  const listing = await db.marketplaceListing.update({
    where: { id },
    data: {
      visibility: data.visibility,
      priceMin: data.priceMin,
      priceMax: data.priceMax,
      currency: data.currency || undefined,
      availableQty: data.availableQty,
      imageUrls: data.imageUrls,
      publishedAt: data.visibility === "PRIVATE" ? null : data.visibility ? new Date() : undefined,
    },
    include: { product: { select: { id: true, name: true, sku: true, uom: true } } },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "MarketplaceListing", entityId: id, before, after: listing })

  return NextResponse.json(listing)
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const before = await db.marketplaceListing.findUnique({ where: { id } })
  if (!before) throw new ApiAuthError("Listing not found", 404)

  await db.marketplaceListing.delete({ where: { id } })
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "MarketplaceListing", entityId: id, before })

  return NextResponse.json({ ok: true })
})
