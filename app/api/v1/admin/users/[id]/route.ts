import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { PERMISSIONS } from "@/lib/rbac"
import { logAudit } from "@/lib/audit"

const updateSchema = z.object({
  status: z.enum(["active", "suspended"]).optional(),
  roleId: z.string().min(1).optional(),
})

export const PATCH = withApiErrors(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { orgId, user: actor, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_USERS)) throw new ApiAuthError("Not authorized", 403)

  const { id } = await context.params
  const input = updateSchema.parse(await request.json())
  const db = tenantDb(orgId)

  const before = await db.user.findUnique({ where: { id }, select: { status: true, roleId: true } })
  if (!before) return NextResponse.json({ error: "User not found" }, { status: 404 })
  if (id === actor.id) throw new ApiAuthError("You can't change your own status or role", 400)

  const user = await db.user.update({ where: { id }, data: input })

  await logAudit({
    orgId,
    userId: actor.id,
    action: input.status ? (input.status === "active" ? "activate_user" : "suspend_user") : "change_user_role",
    entityType: "User",
    entityId: id,
    before,
    after: { status: user.status, roleId: user.roleId },
  })

  return NextResponse.json({ user })
})
