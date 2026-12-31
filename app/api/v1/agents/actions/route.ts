import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { requireAgentSession, canManageAgents } from "@/lib/ai/agent-auth"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId, permissions } = await requireAgentSession()
  const status = z.enum(["PENDING", "APPROVED", "REJECTED", "EXECUTED", "FAILED"]).optional().parse(request.nextUrl.searchParams.get("status") ?? undefined)

  const actions = await tenantDb(orgId).agentActionRequest.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { decidedBy: { select: { name: true } }, assignment: { select: { id: true, title: true } } },
  })
  return NextResponse.json({ actions, canManage: canManageAgents(permissions) })
})
