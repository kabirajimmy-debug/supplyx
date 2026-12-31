import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { customsDeclarationDocumentSchema } from "@/lib/validations/customs"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: declarationId } = await params
  const body = await request.json()
  const data = customsDeclarationDocumentSchema.parse(body)

  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id: declarationId } })
  if (!declaration) return NextResponse.json({ error: "Customs declaration not found" }, { status: 404 })

  const document = await db.customsDeclarationDocument.create({
    data: {
      declarationId,
      type: data.type,
      fileUrl: data.fileUrl,
      fileName: data.fileName,
      documentNumber: data.documentNumber || null,
      issuingAuthority: data.issuingAuthority || null,
      issueDate: data.issueDate ? new Date(data.issueDate) : null,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      isMandatory: data.isMandatory ?? false,
      notes: data.notes || null,
      uploadedById: user.id,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "upload_document", entityType: "CustomsDeclaration", entityId: declarationId, after: document })
  await invalidateTag(orgId, "customs-declarations")

  return NextResponse.json(document, { status: 201 })
})
