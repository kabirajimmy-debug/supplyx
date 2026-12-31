import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireAgentManager } from "@/lib/ai/agent-auth"
import { AgentActionError, addSupplierFromIntel } from "@/lib/ai/agent-actions"

const patchSchema = z.object({ verificationStatus: z.enum(["UNVERIFIED", "VERIFIED", "REJECTED"]) })

/** A person confirming (or ruling out) a discovered supplier — the only way a record becomes VERIFIED. */
export const PATCH = withApiErrors(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user } = await requireAgentManager()
  const { id } = await params
  const { verificationStatus } = patchSchema.parse(await request.json())
  const db = tenantDb(orgId)

  const before = await db.supplierIntelligenceRecord.findFirst({ where: { id } })
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const record = await db.supplierIntelligenceRecord.update({
    where: { id },
    data:
      verificationStatus === "UNVERIFIED"
        ? { verificationStatus, verifiedById: null, verifiedAt: null }
        : { verificationStatus, verifiedById: user.id, verifiedAt: new Date() },
  })
  await logAudit({ orgId, userId: user.id, action: `supplier_intel_${verificationStatus.toLowerCase()}`, entityType: "SupplierIntelligenceRecord", entityId: id, before: { verificationStatus: before.verificationStatus }, after: { verificationStatus } })
  return NextResponse.json(record)
})

/** A person adding a discovered supplier to their own supplier records directly — the click itself is the human decision. */
export const POST = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user } = await requireAgentManager()
  const { id } = await params
  try {
    const supplier = await addSupplierFromIntel(orgId, user.id, id)
    return NextResponse.json(supplier, { status: 201 })
  } catch (error) {
    if (error instanceof AgentActionError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
