import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { decideApproval } from "@/lib/approvals"

type Params = { params: Promise<{ id: string }> }

const decideSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().optional(),
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, role } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const { decision, note } = decideSchema.parse(body)

  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({ where: { id } })
  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (po.status !== "PENDING_APPROVAL") {
    return NextResponse.json({ error: "This PO is not awaiting approval" }, { status: 400 })
  }

  const approvalRequest = await db.approvalRequest.findFirst({
    where: { entityType: "PurchaseOrder", entityId: id, status: "PENDING" },
    orderBy: { createdAt: "desc" },
  })
  if (!approvalRequest) return NextResponse.json({ error: "No pending approval found" }, { status: 400 })

  const updatedApproval = await decideApproval({
    orgId,
    userId: user.id,
    userRoleName: role?.name ?? null,
    approvalRequestId: approvalRequest.id,
    decision,
    note,
  })

  const poStatus = updatedApproval.status === "REJECTED" ? "CANCELLED" : updatedApproval.status === "APPROVED" ? "APPROVED" : "PENDING_APPROVAL"
  const updated = await db.purchaseOrder.update({ where: { id }, data: { status: poStatus } })

  await logAudit({
    orgId,
    userId: user.id,
    action: decision === "APPROVED" ? "approve" : "reject",
    entityType: "PurchaseOrder",
    entityId: id,
    after: { status: updated.status },
  })

  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(updated)
})
