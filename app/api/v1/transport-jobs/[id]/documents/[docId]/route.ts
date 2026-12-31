import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string; docId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: jobId, docId } = await params

  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) return NextResponse.json({ error: "Transport job not found" }, { status: 404 })

  const document = await db.transportJobDocument.findFirst({ where: { id: docId, jobId } })
  if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 })

  await db.transportJobDocument.delete({ where: { id: docId } })
  await logAudit({ orgId, userId: user.id, action: "delete_document", entityType: "TransportJob", entityId: jobId, before: document })
  return NextResponse.json({ ok: true })
})
