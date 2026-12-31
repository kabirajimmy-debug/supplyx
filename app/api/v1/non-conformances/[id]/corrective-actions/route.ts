import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { correctiveActionSchema } from "@/lib/validations/quality"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: nonConformanceId } = await params
  const body = await request.json()
  const data = correctiveActionSchema.parse(body)

  const db = tenantDb(orgId)
  const nc = await db.nonConformance.findUnique({ where: { id: nonConformanceId } })
  if (!nc) return NextResponse.json({ error: "Non-conformance not found" }, { status: 404 })

  const action = await db.correctiveAction.create({
    data: {
      nonConformanceId,
      description: data.description,
      assignedToId: data.assignedToId || null,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
    },
  })

  await db.nonConformance.update({ where: { id: nonConformanceId }, data: { status: "IN_PROGRESS" } })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "CorrectiveAction", entityId: action.id, after: action })

  return NextResponse.json(action, { status: 201 })
})
