import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireTradeParticipant, listTradeDocuments } from "@/lib/trades"
import { ingestDocument } from "@/lib/ai/knowledge"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  await requireTradeParticipant(id, orgId)
  const documents = await listTradeDocuments(id)
  return NextResponse.json({ documents })
})

const uploadSchema = z.object({
  fileUrl: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = uploadSchema.parse(await request.json())

  await requireTradeParticipant(id, orgId)

  const document = await tenantDb(orgId).document.create({
    data: {
      orgId,
      entityType: "Trade",
      entityId: id,
      fileUrl: data.fileUrl,
      fileName: data.fileName,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      uploadedById: user.id,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "upload", entityType: "TradeDocument", entityId: document.id, after: document })

  try {
    await ingestDocument(orgId, document.id)
  } catch (error) {
    console.error("Trade document ingestion failed:", error)
  }

  return NextResponse.json(document, { status: 201 })
})
