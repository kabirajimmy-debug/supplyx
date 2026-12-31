import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireAgentManager } from "@/lib/ai/agent-auth"

/** Confirm an agent's LESSON as true (it then guides future runs as an approved rule) — a human judgement, so manager-only. */
export const PATCH = withApiErrors(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user } = await requireAgentManager()
  const { id } = await params
  const { isVerified } = z.object({ isVerified: z.boolean() }).parse(await request.json())
  const db = tenantDb(orgId)
  const existing = await db.agentMemory.findFirst({ where: { id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
  const memory = await db.agentMemory.update({ where: { id }, data: { isVerified } })
  await logAudit({ orgId, userId: user.id, action: isVerified ? "verify" : "unverify", entityType: "AgentMemory", entityId: id, after: { isVerified } })
  return NextResponse.json(memory)
})

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId, user } = await requireAgentManager()
  const { id } = await params
  const db = tenantDb(orgId)
  const existing = await db.agentMemory.findFirst({ where: { id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
  await db.agentMemory.delete({ where: { id } })
  await logAudit({ orgId, userId: user.id, action: "delete", entityType: "AgentMemory", entityId: id, before: existing })
  return NextResponse.json({ ok: true })
})
