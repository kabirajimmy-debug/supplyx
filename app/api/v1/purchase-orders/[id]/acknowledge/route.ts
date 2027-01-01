import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { optionalDate } from "@/lib/commerce"
import { acknowledgePoSchema } from "@/lib/validations/purchase-order"

type Params = { params: Promise<{ id: string }> }

/** Record the supplier's order acknowledgement (their reference and promised delivery date). */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = acknowledgePoSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.purchaseOrder.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (["DRAFT", "PENDING_APPROVAL", "CANCELLED"].includes(before.status)) {
    return NextResponse.json({ error: "The purchase order must be approved before the supplier can acknowledge it" }, { status: 400 })
  }
  const po = await db.purchaseOrder.update({
    where: { id },
    data: {
      acknowledgedAt: optionalDate(data.acknowledgedAt) ?? new Date(),
      acknowledgementRef: data.acknowledgementRef || null,
      promisedDeliveryDate: optionalDate(data.promisedDeliveryDate),
    },
  })
  await logAudit({ orgId, userId: user.id, action: "acknowledge", entityType: "PurchaseOrder", entityId: id, before, after: po })
  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(po)
})
