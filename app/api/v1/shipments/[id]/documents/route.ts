import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { customsDocumentSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId } = await params
  const body = await request.json()
  const data = customsDocumentSchema.parse(body)

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const document = await db.customsDocument.create({
    data: { shipmentId, type: data.type, fileUrl: data.fileUrl, fileName: data.fileName },
  })

  await logAudit({ orgId, userId: user.id, action: "upload_document", entityType: "Shipment", entityId: shipmentId, after: document })

  return NextResponse.json(document, { status: 201 })
})
