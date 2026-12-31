import { NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { requireAgentSession } from "@/lib/ai/agent-auth"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireAgentSession()
  const reports = await tenantDb(orgId).agentReport.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, assignmentId: true, agentKey: true, reportType: true, title: true, createdAt: true },
  })
  return NextResponse.json({ reports })
})
