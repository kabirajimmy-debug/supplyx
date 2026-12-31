import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { logAudit } from "@/lib/audit"
import { MODULE_KEYS } from "@/lib/modules"

const bodySchema = z.object({
  moduleOverrides: z.record(z.enum(MODULE_KEYS), z.boolean()),
})

export const PATCH = withSuperAdminApiErrors(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireSuperAdminSession()
  const { id } = await context.params
  const { moduleOverrides } = bodySchema.parse(await request.json())

  const before = await prisma.organization.findUnique({ where: { id }, select: { moduleOverrides: true } })
  if (!before) return NextResponse.json({ error: "Organization not found" }, { status: 404 })

  const org = await prisma.organization.update({ where: { id }, data: { moduleOverrides } })

  await logAudit({
    orgId: id,
    userId: user.id,
    action: "update_organization_modules",
    entityType: "Organization",
    entityId: id,
    before: before.moduleOverrides ?? undefined,
    after: moduleOverrides,
  })

  return NextResponse.json({ organization: org })
})
