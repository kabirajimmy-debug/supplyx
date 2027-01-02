import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { customerOutstandingBase } from "@/lib/sales"
import { documentTotals, formatMoney } from "@/lib/commerce"
import { releaseOrderReservations, syncOrderReservations } from "@/lib/deliveries"

type Params = { params: Promise<{ id: string }> }

const schema = z.object({ action: z.enum(["confirm", "ship", "cancel"]), overrideCreditLimit: z.boolean().optional() })

const NEXT: Record<string, { from: string[]; to: "CONFIRMED" | "SHIPPED" | "CANCELLED" }> = {
  confirm: { from: ["DRAFT"], to: "CONFIRMED" },
  ship: { from: ["CONFIRMED"], to: "SHIPPED" },
  cancel: { from: ["DRAFT", "CONFIRMED"], to: "CANCELLED" },
}

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const { action, overrideCreditLimit } = schema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.salesOrder.findUnique({ where: { id }, include: { lines: true, customer: true } })
  if (!before) return NextResponse.json({ error: "Sales order not found" }, { status: 404 })
  const step = NEXT[action]
  if (!step.from.includes(before.status)) {
    return NextResponse.json({ error: `Can't ${action} an order that is ${before.status.toLowerCase()}` }, { status: 400 })
  }

  if (action === "confirm") {
    if (before.customer.status === "ON_HOLD" && !overrideCreditLimit) {
      return NextResponse.json({ error: `${before.customer.name} is on hold.`, code: "customer_on_hold" }, { status: 409 })
    }
    if (before.customer.creditLimit !== null && !overrideCreditLimit) {
      const orderBase = documentTotals(before.lines, { shipping: before.shippingCost }).total * Number(before.exchangeRate ?? 1)
      const exposure = (await customerOutstandingBase(orgId, before.customerId)) + orderBase
      const limit = Number(before.customer.creditLimit)
      if (exposure > limit) {
        return NextResponse.json(
          {
            error: `This order takes ${before.customer.name} to ${formatMoney(exposure, org.currency)} against a credit limit of ${formatMoney(limit, org.currency)}.`,
            code: "credit_limit",
          },
          { status: 409 }
        )
      }
    }
  }

  if (action === "ship" && before.lines.some((l) => l.productId)) {
    return NextResponse.json({ error: "This order has stocked items: create a delivery note so the stock leaves the warehouse" }, { status: 400 })
  }
  if (action === "cancel" && before.lines.some((l) => Number(l.deliveredQty) > 0)) {
    return NextResponse.json({ error: "Goods have been delivered on this order; cancel those deliveries (or record a return) first" }, { status: 400 })
  }

  const order = await db.salesOrder.update({ where: { id }, data: { status: step.to } })
  let shortages: Awaited<ReturnType<typeof syncOrderReservations>> = []
  if (action === "confirm") shortages = await syncOrderReservations(orgId, user.id, id)
  if (action === "cancel") await releaseOrderReservations(orgId, id)
  await logAudit({ orgId, userId: user.id, action, entityType: "SalesOrder", entityId: id, before, after: order })
  return NextResponse.json({ ...order, shortages })
})
