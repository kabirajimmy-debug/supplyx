import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { PERMISSIONS } from "@/lib/rbac"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [systemRoles, orgRoles] = await Promise.all([
    prisma.role.findMany({ where: { isSystem: true, orgId: null }, orderBy: { name: "asc" } }),
    db.role.findMany({ where: { isSystem: false }, orderBy: { name: "asc" } }),
  ])

  return NextResponse.json({ roles: [...systemRoles, ...orgRoles] })
})

const createRoleSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  permissions: z.array(z.string()),
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, permissions: actorPermissions } = await requireApiSession()
  if (!actorPermissions.includes(PERMISSIONS.ADMIN.MANAGE_ROLES)) throw new ApiAuthError("Not authorized", 403)

  const db = tenantDb(orgId)
  const input = createRoleSchema.parse(await request.json())

  const role = await db.role.create({
    data: { name: input.name, description: input.description, permissions: input.permissions, isSystem: false },
  })

  return NextResponse.json({ role })
})
