import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { buildStorageKey, getPresignedUploadUrl, isStorageConfigured, UploadValidationError } from "@/lib/storage"

const presignSchema = z.object({
  entityType: z.string(),
  entityId: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  fileSize: z.number().int().positive(),
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()

  if (!isStorageConfigured()) {
    return NextResponse.json(
      { error: "File storage isn't configured yet (missing R2 env vars) — uploads are disabled until it is." },
      { status: 503 }
    )
  }

  const body = await request.json()
  const { entityType, entityId, fileName, contentType, fileSize } = presignSchema.parse(body)

  const key = buildStorageKey(orgId, entityType, entityId, fileName)
  try {
    const { uploadUrl, publicUrl } = await getPresignedUploadUrl(key, contentType, fileSize)
    return NextResponse.json({ uploadUrl, publicUrl, fileName })
  } catch (error) {
    if (error instanceof UploadValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
})
