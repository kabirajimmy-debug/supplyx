import { NextRequest, NextResponse } from "next/server"
import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { PERMISSIONS } from "@/lib/rbac"
import { tenantDb } from "@/lib/tenant-db"

/** Revoke a key: it stops working immediately and cannot be restored. The row is kept for the audit trail. */
export const DELETE = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)

  const { id } = await params
  const db = tenantDb(orgId)
  const key = await db.apiKey.findFirst({ where: { id }, select: { id: true, name: true, revokedAt: true } })
  if (!key) throw new ApiAuthError("API key not found", 404)
  if (!key.revokedAt) {
    await db.apiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } })
    await logAudit({ orgId, userId: user.id, action: "revoke", entityType: "ApiKey", entityId: key.id, before: { name: key.name, revoked: false }, after: { revoked: true } })
  }
  return NextResponse.json({ ok: true })
})
