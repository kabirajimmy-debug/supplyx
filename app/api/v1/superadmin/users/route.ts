import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"

export const GET = withSuperAdminApiErrors(async () => {
  await requireSuperAdminSession()

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      isSuperAdmin: true,
      createdAt: true,
      org: { select: { id: true, name: true } },
      role: { select: { name: true } },
    },
  })

  return NextResponse.json({ users })
})
