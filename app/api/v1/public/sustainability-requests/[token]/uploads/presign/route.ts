import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { getPublicSustainabilityRequest } from "@/lib/sustainability"
import { buildStorageKey, getPresignedUploadUrl, isStorageConfigured, UploadValidationError } from "@/lib/storage"

type Params = { params: Promise<{ token: string }> }

const presignSchema = z.object({
  fileName: z.string(),
  contentType: z.string(),
  fileSize: z.number().int().positive(),
})

/**
 * No requireApiSession() — the request's own publicToken IS the
 * authentication, same as every other public/[token] route. Only usable
 * while that specific request exists; a guessed/expired token gets a plain
 * 404, never a working upload URL.
 */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { token } = await params
  const sustainabilityRequest = await getPublicSustainabilityRequest(token)
  if (!sustainabilityRequest) return NextResponse.json({ error: "Not found" }, { status: 404 })

  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "File storage isn't configured yet — evidence uploads are disabled until it is." }, { status: 503 })
  }

  const { fileName, contentType, fileSize } = presignSchema.parse(await request.json())
  const key = buildStorageKey(sustainabilityRequest.orgId, "SupplierSustainabilityRequest", sustainabilityRequest.id, fileName)

  try {
    const { uploadUrl, publicUrl } = await getPresignedUploadUrl(key, contentType, fileSize)
    return NextResponse.json({ uploadUrl, publicUrl, fileName })
  } catch (error) {
    if (error instanceof UploadValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
})
