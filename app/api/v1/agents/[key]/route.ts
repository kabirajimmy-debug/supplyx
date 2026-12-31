import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireAgentManager } from "@/lib/ai/agent-auth"
import { isAgentKey } from "@/lib/ai/agent-registry"

const bodySchema = z.object({ enabled: z.boolean() })

/** Organization-level agent activation. */
export const PATCH = withApiErrors(async (request: NextRequest, { params }: { params: Promise<{ key: string }> }) => {
  const { orgId, user } = await requireAgentManager()
  const { key } = await params
  if (!isAgentKey(key)) return NextResponse.json({ error: "Unknown agent" }, { status: 404 })
  const { enabled } = bodySchema.parse(await request.json())

  const setting = await tenantDb(orgId).agentSetting.upsert({
    where: { orgId_agentKey: { orgId, agentKey: key } },
    create: { orgId, agentKey: key, enabled },
    update: { enabled },
  })
  await logAudit({ orgId, userId: user.id, action: enabled ? "activate_agent" : "deactivate_agent", entityType: "AgentSetting", entityId: setting.id, after: setting })
  return NextResponse.json(setting)
})
