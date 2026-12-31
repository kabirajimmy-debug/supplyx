import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const order = await tenantDb(orgId).productionOrder.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, name: true, sku: true, uom: true } },
      warehouse: { select: { id: true, name: true } },
      finishedGoodsWarehouse: { select: { id: true, name: true } },
      routing: { select: { id: true, name: true } },
      bom: {
        include: {
          components: { include: { componentProduct: { select: { name: true, sku: true } } } },
          byProducts: { include: { product: { select: { name: true, sku: true } } } },
        },
      },
      materialIssues: { include: { componentProduct: { select: { name: true, sku: true } } } },
      operations: { include: { workCenter: { include: { equipment: true } } }, orderBy: { stepOrder: "asc" } },
    },
  })

  if (!order) return NextResponse.json({ error: "Production order not found" }, { status: 404 })
  return NextResponse.json(order)
})
