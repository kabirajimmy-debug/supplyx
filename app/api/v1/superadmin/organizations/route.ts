import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { createOrganization, tenantCode } from "@/lib/organizations"

export const GET = withSuperAdminApiErrors(async () => {
  await requireSuperAdminSession()

  const orgs = await prisma.organization.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      subscriptionPlan: { select: { id: true, name: true, key: true } },
      _count: { select: { users: true } },
      auditLogs: { take: 1, orderBy: { createdAt: "desc" }, select: { createdAt: true } },
    },
  })

  return NextResponse.json({
    organizations: orgs.map((org) => ({
      id: org.id,
      name: org.name,
      tenantCode: tenantCode(org.tenantSeq),
      country: org.country,
      status: org.status,
      plan: org.subscriptionPlan,
      userCount: org._count.users,
      createdAt: org.createdAt,
      lastActivity: org.auditLogs[0]?.createdAt ?? null,
    })),
  })
})

const createOrgSchema = z.object({
  name: z.string().min(1),
  country: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  taxId: z.string().optional(),
  currency: z.string().optional(),
  status: z.enum(["ACTIVE", "TRIAL"]),
  subscriptionPlanId: z.string().optional(),
  adminName: z.string().min(1),
  adminEmail: z.string().email(),
})

export const POST = withSuperAdminApiErrors(async (request: NextRequest) => {
  const { user } = await requireSuperAdminSession()
  const input = createOrgSchema.parse(await request.json())

  const result = await createOrganization({ ...input, email: input.email || undefined }, user.id)

  return NextResponse.json({
    organization: { id: result.org.id, name: result.org.name, tenantCode: tenantCode(result.org.tenantSeq), status: result.org.status },
    inviteUrl: result.inviteUrl,
    emailSent: result.emailSent,
  })
})
