import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { renewContract } from "@/lib/contracts"

type Params = { params: Promise<{ id: string }> }

const schema = z.object({ action: z.enum(["activate", "terminate", "renew"]) })

/** Lifecycle actions: activate a draft, terminate early, or renew for another term. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { action } = schema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.contract.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Contract not found" }, { status: 404 })

  let contract
  if (action === "activate") {
    if (before.status !== "DRAFT") return NextResponse.json({ error: "Only a draft contract can be activated" }, { status: 400 })
    contract = await db.contract.update({ where: { id }, data: { status: "ACTIVE" } })
  } else if (action === "terminate") {
    if (before.status === "TERMINATED") return NextResponse.json({ error: "Already terminated" }, { status: 400 })
    contract = await db.contract.update({ where: { id }, data: { status: "TERMINATED" } })
  } else {
    if (before.status === "TERMINATED") return NextResponse.json({ error: "A terminated contract can't be renewed" }, { status: 400 })
    contract = await renewContract(orgId, id)
  }

  await logAudit({ orgId, userId: user.id, action, entityType: "Contract", entityId: id, before, after: contract })
  return NextResponse.json(contract)
})
