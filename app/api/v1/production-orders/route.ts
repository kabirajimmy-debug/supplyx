import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { productionOrderSchema } from "@/lib/validations/manufacturing"
import { nextProductionOrderNumber, generateOperationsFromRouting, computeForwardSchedule, computeBackwardSchedule } from "@/lib/manufacturing"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const productionOrders = await db.productionOrder.findMany({
    orderBy: { createdAt: "desc" },
    include: { product: { select: { name: true, sku: true } }, warehouse: { select: { name: true } } },
  })
  return NextResponse.json({ productionOrders })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = productionOrderSchema.parse(body)

  const db = tenantDb(orgId)
  const order = await db.productionOrder.create({
    data: {
      orgId,
      orderNumber: await nextProductionOrderNumber(orgId),
      productId: data.productId,
      bomId: data.bomId,
      routingId: data.routingId || null,
      warehouseId: data.warehouseId,
      finishedGoodsWarehouseId: data.finishedGoodsWarehouseId || null,
      qty: data.qty,
      productionType: data.productionType ?? "STANDARD",
      priority: data.priority ?? "NORMAL",
      schedulingMode: data.schedulingMode ?? "MANUAL",
      materialReservationMode: data.materialReservationMode ?? "NOT_YET",
      plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : null,
      plannedCompletionDate: data.plannedCompletionDate ? new Date(data.plannedCompletionDate) : null,
      customerDeliveryDate: data.customerDeliveryDate ? new Date(data.customerDeliveryDate) : null,
      status: "DRAFT",
    },
  })

  let finalOrder = order

  if (data.routingId) {
    const operations = await generateOperationsFromRouting(orgId, order.id, data.routingId)

    // Simple sequential scheduling from the routing's total standard time —
    // see computeForwardSchedule()/computeBackwardSchedule() for what this
    // does and doesn't account for.
    if (data.schedulingMode === "FORWARD" && order.plannedStartDate) {
      const plannedCompletionDate = computeForwardSchedule(order.plannedStartDate, operations)
      finalOrder = await db.productionOrder.update({ where: { id: order.id }, data: { plannedCompletionDate } })
    } else if (data.schedulingMode === "BACKWARD" && order.plannedCompletionDate) {
      const plannedStartDate = computeBackwardSchedule(order.plannedCompletionDate, operations)
      finalOrder = await db.productionOrder.update({ where: { id: order.id }, data: { plannedStartDate } })
    }
  }

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "ProductionOrder", entityId: order.id, after: finalOrder })

  return NextResponse.json(finalOrder, { status: 201 })
})
