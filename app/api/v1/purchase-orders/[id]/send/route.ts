import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string }> }

/** Mark an approved PO as sent to the supplier (the PDF is downloaded and sent by the buyer). */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const before = await db.purchaseOrder.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (before.status !== "APPROVED" && before.status !== "SENT") {
    return NextResponse.json({ error: "Only an approved purchase order can be sent" }, { status: 400 })
  }
  const po = await db.purchaseOrder.update({ where: { id }, data: { status: "SENT", sentAt: new Date() } })
  await logAudit({ orgId, userId: user.id, action: "send", entityType: "PurchaseOrder", entityId: id, before, after: po })
  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(po)
})
