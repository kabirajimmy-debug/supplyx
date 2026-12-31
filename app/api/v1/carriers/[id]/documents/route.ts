import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { carrierDocumentSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: carrierId } = await params
  const data = carrierDocumentSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const carrier = await db.carrier.findUnique({ where: { id: carrierId } })
  if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })

  const document = await db.carrierDocument.create({
    data: {
      carrierId,
      type: data.type,
      documentNumber: data.documentNumber || null,
      issueDate: data.issueDate ? new Date(data.issueDate) : null,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      fileUrl: data.fileUrl || null,
      fileName: data.fileName || null,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "add_document", entityType: "Carrier", entityId: carrierId, after: document })
  return NextResponse.json(document, { status: 201 })
})
