import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const before = await db.document.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Document not found" }, { status: 404 })

  await db.document.delete({ where: { id } })
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "Document", entityId: id, before })
  return NextResponse.json({ success: true })
})
