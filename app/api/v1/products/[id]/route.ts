import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getCachedOrFetch, invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { productSchema } from "@/lib/validations/product"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const product = await getCachedOrFetch(
    orgId,
    `products:detail:${id}`,
    () =>
      tenantDb(orgId).product.findUnique({
        where: { id },
        include: { category: true, supplier: true },
      }),
    { ttlSeconds: 60, tags: ["products"] }
  )

  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 })
  return NextResponse.json(product)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const data = productSchema.parse(body)

  const db = tenantDb(orgId)
  const before = await db.product.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Product not found" }, { status: 404 })

  const product = await db.product.update({
    where: { id },
    data: {
      sku: data.sku,
      name: data.name,
      status: data.status,
      categoryId: data.categoryId || null,
      description: data.description,
      uom: data.uom,
      hsCode: data.hsCode,
      countryOfOrigin: data.countryOfOrigin,
      barcode: data.barcode,
      weightKg: data.weightKg,
      cost: data.cost,
      sellingPrice: data.sellingPrice,
      batchTracked: data.batchTracked,
      ...(data.inspectOnReceipt !== undefined ? { inspectOnReceipt: data.inspectOnReceipt } : {}),
      ...(data.efrisCommodityCode !== undefined ? { efrisCommodityCode: data.efrisCommodityCode || null } : {}),
      serialTracked: data.serialTracked,
      supplierId: data.supplierId || null,
    },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "update",
    entityType: "Product",
    entityId: product.id,
    before,
    after: product,
  })

  await invalidateTag(orgId, "products")

  return NextResponse.json(product)
})
