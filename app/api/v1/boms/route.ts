import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { bomSchema } from "@/lib/validations/manufacturing"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const boms = await db.bOM.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    include: {
      product: { select: { name: true, sku: true } },
      components: { include: { componentProduct: { select: { name: true, sku: true } } } },
      byProducts: { include: { product: { select: { name: true, sku: true } } } },
    },
  })
  return NextResponse.json({ boms })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = bomSchema.parse(body)

  const db = tenantDb(orgId)
  const bom = await db.bOM.create({
    data: {
      orgId,
      productId: data.productId,
      version: data.version,
      components: {
        create: data.components.map((c) => ({ componentProductId: c.componentProductId, qtyPer: c.qtyPer, uom: c.uom })),
      },
      byProducts: data.byProducts
        ? { create: data.byProducts.map((b) => ({ productId: b.productId, qtyPer: b.qtyPer, description: b.description || null })) }
        : undefined,
    },
    include: { components: true, byProducts: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "BOM", entityId: bom.id, after: bom })

  return NextResponse.json(bom, { status: 201 })
})
