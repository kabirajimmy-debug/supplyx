import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { logAudit } from "@/lib/audit"

const bodySchema = z.object({ status: z.enum(["active", "suspended"]) })

export const PATCH = withSuperAdminApiErrors(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { user: actor } = await requireSuperAdminSession()
  const { id } = await context.params
  const { status } = bodySchema.parse(await request.json())

  const target = await prisma.user.findUnique({ where: { id }, select: { orgId: true, status: true } })
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 })

  const user = await prisma.user.update({ where: { id }, data: { status } })

  if (target.orgId) {
    await logAudit({
      orgId: target.orgId,
      userId: actor.id,
      action: status === "active" ? "activate_user" : "suspend_user",
      entityType: "User",
      entityId: id,
      before: { status: target.status },
      after: { status },
    })
  }

  return NextResponse.json({ user })
})
