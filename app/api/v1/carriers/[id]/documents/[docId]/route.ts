import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string; docId: string }> }

export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: carrierId, docId } = await params

  const db = tenantDb(orgId)
  const carrier = await db.carrier.findUnique({ where: { id: carrierId } })
  if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })

  const document = await db.carrierDocument.findFirst({ where: { id: docId, carrierId } })
  if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 })

  await db.carrierDocument.delete({ where: { id: docId } })
  await logAudit({ orgId, userId: user.id, action: "delete_document", entityType: "Carrier", entityId: carrierId, before: document })
  return NextResponse.json({ ok: true })
})
