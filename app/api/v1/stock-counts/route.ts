import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const stockCounts = await db.stockCount.findMany({
    orderBy: { createdAt: "desc" },
    include: { warehouse: { select: { name: true } }, lines: { include: { product: { select: { name: true, sku: true } } } } },
  })
  return NextResponse.json({ stockCounts })
})

const createSchema = z.object({ warehouseId: z.string() })

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const { warehouseId } = createSchema.parse(body)

  const db = tenantDb(orgId)
  const stockByProduct = await db.inventoryTransaction.groupBy({ by: ["productId"], where: { warehouseId }, _sum: { qty: true } })
  const nonZero = stockByProduct.filter((s) => Number(s._sum.qty ?? 0) !== 0)

  const stockCount = await db.stockCount.create({
    data: {
      orgId,
      warehouseId,
      status: "IN_PROGRESS",
      lines: {
        create: nonZero.map((s) => ({ productId: s.productId, systemQty: s._sum.qty ?? 0 })),
      },
    },
    include: { lines: { include: { product: { select: { name: true, sku: true } } } } },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "StockCount", entityId: stockCount.id, after: stockCount })

  return NextResponse.json(stockCount, { status: 201 })
})
