import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"

export const GET = withSuperAdminApiErrors(async () => {
  await requireSuperAdminSession()

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { user: { select: { name: true } }, org: { select: { name: true } } },
  })

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      orgName: l.org.name,
      userName: l.user?.name ?? "System",
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      createdAt: l.createdAt,
    })),
  })
})
