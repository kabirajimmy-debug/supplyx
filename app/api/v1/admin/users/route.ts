import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { PERMISSIONS } from "@/lib/rbac"
import { inviteOrgUser } from "@/lib/organizations"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, status: true, createdAt: true, role: { select: { id: true, name: true } } },
  })
  return NextResponse.json({ users })
})

const inviteSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  roleId: z.string().min(1),
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_USERS)) throw new ApiAuthError("Not authorized", 403)

  const input = inviteSchema.parse(await request.json())
  const result = await inviteOrgUser(orgId, user.id, input.roleId, input.email, input.name)

  return NextResponse.json({ inviteUrl: result.inviteUrl, emailSent: result.emailSent })
})
