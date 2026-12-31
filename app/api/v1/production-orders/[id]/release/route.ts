import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const order = await db.productionOrder.findUnique({ where: { id } })
  if (!order) return NextResponse.json({ error: "Production order not found" }, { status: 404 })
  if (order.status !== "DRAFT") return NextResponse.json({ error: "Only a draft order can be released" }, { status: 400 })

  const updated = await db.productionOrder.update({ where: { id }, data: { status: "RELEASED" } })
  await logAudit({ orgId, userId: user.id, action: "release", entityType: "ProductionOrder", entityId: id, after: updated })

  return NextResponse.json(updated)
})
