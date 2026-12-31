import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { logAudit } from "@/lib/audit"
import { tenantCode } from "@/lib/organizations"
import { resolveEntitlements } from "@/lib/entitlements"

export const GET = withSuperAdminApiErrors(async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  await requireSuperAdminSession()
  const { id } = await context.params

  const org = await prisma.organization.findUnique({
    where: { id },
    include: {
      subscriptionPlan: true,
      users: { select: { id: true, name: true, email: true, status: true, isSuperAdmin: true, createdAt: true, role: { select: { name: true } } } },
      auditLogs: { orderBy: { createdAt: "desc" }, take: 50, include: { user: { select: { name: true } } } },
    },
  })
  if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 })

  return NextResponse.json({
    organization: {
      id: org.id,
      name: org.name,
      tenantCode: tenantCode(org.tenantSeq),
      country: org.country,
      address: org.address,
      phone: org.phone,
      email: org.email,
      taxId: org.taxId,
      currency: org.currency,
      status: org.status,
      subscriptionPlan: org.subscriptionPlan,
      moduleOverrides: (org.moduleOverrides as Record<string, boolean> | null) ?? {},
      entitledModules: [...resolveEntitlements(org)],
      createdAt: org.createdAt,
    },
    users: org.users,
    auditLogs: org.auditLogs.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      userName: a.user?.name ?? "System",
      createdAt: a.createdAt,
    })),
  })
})

const updateSchema = z.object({
  status: z.enum(["PENDING", "ACTIVE", "TRIAL", "SUSPENDED", "CANCELLED", "EXPIRED"]).optional(),
  subscriptionPlanId: z.string().nullable().optional(),
})

export const PATCH = withSuperAdminApiErrors(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireSuperAdminSession()
  const { id } = await context.params
  const input = updateSchema.parse(await request.json())

  const before = await prisma.organization.findUnique({ where: { id }, select: { status: true, subscriptionPlanId: true } })
  if (!before) return NextResponse.json({ error: "Organization not found" }, { status: 404 })

  const org = await prisma.organization.update({ where: { id }, data: input })

  await logAudit({
    orgId: id,
    userId: user.id,
    action: "update_organization_subscription",
    entityType: "Organization",
    entityId: id,
    before,
    after: { status: org.status, subscriptionPlanId: org.subscriptionPlanId },
  })

  return NextResponse.json({ organization: org })
})
