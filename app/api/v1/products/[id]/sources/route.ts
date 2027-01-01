import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { productSourceSchema } from "@/lib/validations/network"

type Params = { params: Promise<{ id: string }> }

function sourceData(data: ReturnType<typeof productSourceSchema.parse>) {
  return {
    supplierId: data.supplierId,
    siteId: data.siteId || null,
    isPreferred: data.isPreferred ?? false,
    sharePercent: data.sharePercent ?? null,
    unitPrice: data.unitPrice ?? null,
    currency: data.currency || null,
    leadTimeDays: data.leadTimeDays ?? null,
    moq: data.moq ?? null,
    supplierSku: data.supplierSku || null,
    countryOfOrigin: data.countryOfOrigin || null,
    notes: data.notes || null,
  }
}

/** Where a product comes from: suppliers, their sites, prices and lead times. */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const sources = await tenantDb(orgId).productSource.findMany({
    where: { productId: id },
    orderBy: [{ isPreferred: "desc" }, { createdAt: "asc" }],
    include: {
      supplier: { select: { id: true, name: true, country: true, riskScore: true } },
      site: { select: { id: true, name: true, city: true, country: true } },
    },
  })
  return NextResponse.json({ sources })
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = productSourceSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const product = await db.product.findUnique({ where: { id }, select: { id: true } })
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 })
  if (data.siteId) {
    const site = await db.supplierSite.findUnique({ where: { id: data.siteId }, select: { supplierId: true } })
    if (!site || site.supplierId !== data.supplierId) return NextResponse.json({ error: "That site belongs to a different supplier" }, { status: 400 })
  }
  if (data.isPreferred) await db.productSource.updateMany({ where: { productId: id }, data: { isPreferred: false } })
  const source = await db.productSource.create({ data: { orgId, productId: id, ...sourceData(data) } })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "ProductSource", entityId: source.id, after: source })
  return NextResponse.json(source, { status: 201 })
})
