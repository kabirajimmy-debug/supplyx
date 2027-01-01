import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"

type Params = { params: Promise<{ id: string; sourceId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, sourceId } = await params
  const db = tenantDb(orgId)
  const before = await db.productSource.findUnique({ where: { id: sourceId } })
  if (!before || before.productId !== id) return NextResponse.json({ error: "Source not found" }, { status: 404 })
  await db.productSource.delete({ where: { id: sourceId } })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "ProductSource", entityId: sourceId, before })
  return NextResponse.json({ ok: true })
})
