import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { startApproval } from "@/lib/approvals"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const requisition = await db.requisition.findUnique({ where: { id }, include: { lines: true } })
  if (!requisition) return NextResponse.json({ error: "Requisition not found" }, { status: 404 })
  if (requisition.status !== "DRAFT") {
    return NextResponse.json({ error: "Only draft requisitions can be submitted" }, { status: 400 })
  }

  const amount = requisition.lines.reduce((sum, line) => sum + Number(line.targetPrice ?? 0) * Number(line.qty), 0)
  const approval = await startApproval({ orgId, entityType: "Requisition", entityId: id, amount, requestedById: user.id })

  const updated = await db.requisition.update({
    where: { id },
    data: { status: approval ? "PENDING_APPROVAL" : "APPROVED" },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "submit",
    entityType: "Requisition",
    entityId: id,
    before: { status: requisition.status },
    after: { status: updated.status, autoApproved: !approval },
  })

  return NextResponse.json(updated)
})
