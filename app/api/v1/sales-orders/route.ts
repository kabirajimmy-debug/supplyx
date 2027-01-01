import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { salesOrderSchema } from "@/lib/validations/sales"
import { nextSalesOrderNumber, salesLinesData, salesOrderData } from "@/lib/sales"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const salesOrders = await tenantDb(orgId).salesOrder.findMany({
    orderBy: { orderDate: "desc" },
    include: {
      customer: { select: { name: true, country: true } },
      lines: { select: { qty: true, unitPrice: true, discountPercent: true, taxRatePercent: true } },
    },
  })
  return NextResponse.json({ salesOrders })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  const data = salesOrderSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const order = await db.salesOrder.create({
    data: {
      orgId,
      orderNumber: await nextSalesOrderNumber(orgId),
      ...(await salesOrderData(orgId, org.currency, data)),
      status: "DRAFT",
      lines: { create: salesLinesData(data.lines) },
    },
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "SalesOrder", entityId: order.id, after: order })
  return NextResponse.json(order, { status: 201 })
})
