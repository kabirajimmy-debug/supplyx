import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, requireAiEntitlement, withApiErrors, ApiAuthError } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, org, user } = await requireApiSession()
  requireAiEntitlement(org)
  const { id } = await params

  const conversation = await tenantDb(orgId).aIConversation.findFirst({
    where: { id, userId: user.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  })
  if (!conversation) throw new ApiAuthError("Conversation not found", 404)

  return NextResponse.json(conversation)
})
