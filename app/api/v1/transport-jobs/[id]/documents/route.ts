import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { transportJobDocumentSchema } from "@/lib/validations/transport"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: jobId } = await params
  const data = transportJobDocumentSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) return NextResponse.json({ error: "Transport job not found" }, { status: 404 })

  const document = await db.transportJobDocument.create({
    data: { jobId, type: data.type, fileUrl: data.fileUrl, fileName: data.fileName },
  })

  await logAudit({ orgId, userId: user.id, action: "add_document", entityType: "TransportJob", entityId: jobId, after: document })
  return NextResponse.json(document, { status: 201 })
})
