import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { startApproval } from "@/lib/approvals"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { lines: true } })
  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (po.status !== "DRAFT") {
    return NextResponse.json({ error: "Only draft POs can be submitted" }, { status: 400 })
  }

  const amount = po.lines.reduce((sum, line) => sum + Number(line.unitPrice) * Number(line.qty), 0)
  const approval = await startApproval({ orgId, entityType: "PurchaseOrder", entityId: id, amount, requestedById: user.id })

  const updated = await db.purchaseOrder.update({
    where: { id },
    data: { status: approval ? "PENDING_APPROVAL" : "APPROVED" },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "submit",
    entityType: "PurchaseOrder",
    entityId: id,
    before: { status: po.status },
    after: { status: updated.status, autoApproved: !approval },
  })

  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(updated)
})
