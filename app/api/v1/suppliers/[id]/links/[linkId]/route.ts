import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"

type Params = { params: Promise<{ id: string; linkId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, linkId } = await params
  const db = tenantDb(orgId)
  const before = await db.supplierLink.findUnique({ where: { id: linkId } })
  if (!before || (before.supplierId !== id && before.subSupplierId !== id)) return NextResponse.json({ error: "Link not found" }, { status: 404 })
  await db.supplierLink.delete({ where: { id: linkId } })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "SupplierLink", entityId: linkId, before })
  return NextResponse.json({ ok: true })
})
