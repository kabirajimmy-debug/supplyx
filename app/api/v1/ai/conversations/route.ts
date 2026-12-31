import { NextResponse } from "next/server"
import { requireApiSession, requireAiEntitlement, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId, org, user } = await requireApiSession()
  requireAiEntitlement(org)

  const conversations = await tenantDb(orgId).aIConversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, createdAt: true, updatedAt: true },
    take: 50,
  })

  return NextResponse.json({ conversations })
})
