import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getCachedOrFetch, invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { productSchema } from "@/lib/validations/product"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)

  const page = Math.max(1, Number(searchParams.get("page") ?? "1"))
  const pageSize = Math.min(200, Math.max(1, Number(searchParams.get("pageSize") ?? "100")))
  const status = searchParams.get("status") ?? undefined
  const q = searchParams.get("q")?.trim() ?? undefined

  const cacheKey = `products:list:${page}:${pageSize}:${status ?? "all"}:${q ?? ""}`

  const result = await getCachedOrFetch(
    orgId,
    cacheKey,
    async () => {
      const db = tenantDb(orgId)
      const where = {
        ...(status ? { status: status as never } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { sku: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      }

      const [products, total] = await Promise.all([
        db.product.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: { category: { select: { id: true, name: true } }, supplier: { select: { id: true, name: true } } },
        }),
        db.product.count({ where }),
      ])

      return { products, total, page, pageSize }
    },
    { ttlSeconds: 60, tags: ["products"] }
  )

  return NextResponse.json(result)
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = productSchema.parse(body)

  const db = tenantDb(orgId)
  const product = await db.product.create({
    data: {
      orgId,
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
      inspectOnReceipt: data.inspectOnReceipt ?? false,
      efrisCommodityCode: data.efrisCommodityCode || null,
      serialTracked: data.serialTracked,
      supplierId: data.supplierId || null,
    },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "create",
    entityType: "Product",
    entityId: product.id,
    after: product,
  })

  await invalidateTag(orgId, "products")

  return NextResponse.json(product, { status: 201 })
})
