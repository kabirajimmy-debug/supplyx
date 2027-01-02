import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { salesOrderSchema } from "@/lib/validations/sales"
import { salesLinesData, salesOrderData } from "@/lib/sales"
import { syncOrderReservations } from "@/lib/deliveries"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const order = await tenantDb(orgId).salesOrder.findUnique({
    where: { id },
    include: {
      customer: true,
      shipFromWarehouse: { select: { id: true, name: true, address: true, city: true, country: true } },
      lines: { include: { product: { select: { sku: true, name: true } } } },
      invoices: { select: { id: true, invoiceNumber: true, type: true, status: true, total: true, currency: true } },
      deliveries: {
        orderBy: { createdAt: "desc" },
        select: { id: true, deliveryNumber: true, status: true, dispatchedAt: true, podReceivedBy: true, podReceivedAt: true, warehouse: { select: { name: true } }, _count: { select: { lines: true } } },
      },
      shipments: { select: { id: true, referenceNumber: true, status: true, mode: true, eta: true } },
      reservations: { where: { status: "ACTIVE" }, select: { salesOrderLineId: true, qty: true } },
    },
  })
  if (!order) return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
  return NextResponse.json(order)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const data = salesOrderSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.salesOrder.findUnique({ where: { id }, include: { lines: true } })
  if (!before) return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
  if (!["DRAFT", "CONFIRMED"].includes(before.status)) {
    return NextResponse.json({ error: "A shipped, invoiced or cancelled order can't be edited" }, { status: 400 })
  }
  if (before.lines.some((l) => Number(l.deliveredQty) > 0)) {
    return NextResponse.json({ error: "Goods have already been delivered on this order, so its lines can't be changed" }, { status: 400 })
  }
  const order = await db.salesOrder.update({
    where: { id },
    data: { ...(await salesOrderData(orgId, org.currency, data)), lines: { deleteMany: {}, create: salesLinesData(data.lines) } },
  })
  // Reservations follow the edited lines.
  const shortages = before.status === "CONFIRMED" ? await syncOrderReservations(orgId, user.id, id) : []
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "SalesOrder", entityId: id, before, after: order })
  return NextResponse.json({ ...order, shortages })
})
