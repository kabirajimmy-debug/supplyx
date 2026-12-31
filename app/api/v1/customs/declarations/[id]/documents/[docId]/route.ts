import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"

type Params = { params: Promise<{ id: string; docId: string }> }

// Removes the row only — never the underlying R2 object, since an amended
// version of this declaration may still reference the same uploaded file.
export const DELETE = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: declarationId, docId } = await params

  const db = tenantDb(orgId)
  const declaration = await db.customsDeclaration.findUnique({ where: { id: declarationId } })
  if (!declaration) return NextResponse.json({ error: "Customs declaration not found" }, { status: 404 })

  const document = await db.customsDeclarationDocument.findUnique({ where: { id: docId } })
  if (!document || document.declarationId !== declarationId) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 })
  }

  await db.customsDeclarationDocument.delete({ where: { id: docId } })
  await logAudit({ orgId, userId: user.id, action: "delete_document", entityType: "CustomsDeclaration", entityId: declarationId, before: document })
  await invalidateTag(orgId, "customs-declarations")

  return NextResponse.json({ success: true })
})
