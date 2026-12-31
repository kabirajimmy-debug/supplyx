import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, requireAiEntitlement, withApiErrors } from "@/lib/api-auth"
import { generateMaintenanceGuidance } from "@/lib/ai/maintenance-advisor"
import { isAiConfigured } from "@/lib/ai/client"

const bodySchema = z.object({ equipmentId: z.string().min(1), description: z.string().min(1) })

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  requireAiEntitlement(org)

  if (!isAiConfigured()) {
    return NextResponse.json({ error: "Maintenance guidance isn't configured yet (missing GEMINI_API_KEY)." }, { status: 503 })
  }

  const { equipmentId, description } = bodySchema.parse(await request.json())
  const guidance = await generateMaintenanceGuidance(orgId, user.id, equipmentId, description)
  return NextResponse.json({ guidance })
})
