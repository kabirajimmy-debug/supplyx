import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getCachedOrFetch, invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { productCategorySchema } from "@/lib/validations/product"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()

  const categories = await getCachedOrFetch(
    orgId,
    "product-categories:list",
    () => tenantDb(orgId).productCategory.findMany({ orderBy: { name: "asc" } }),
    { ttlSeconds: 300, tags: ["product-categories"] }
  )

  return NextResponse.json({ categories })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = productCategorySchema.parse(body)

  const category = await tenantDb(orgId).productCategory.create({
    data: { orgId, name: data.name, parentId: data.parentId || null },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "ProductCategory", entityId: category.id, after: category })
  await invalidateTag(orgId, "product-categories")

  return NextResponse.json(category, { status: 201 })
})
