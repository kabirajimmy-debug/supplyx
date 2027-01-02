import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { supplierByToken } from "@/lib/supplier-portal"
import { buildStorageKey, getPresignedUploadUrl, isStorageConfigured, UploadValidationError } from "@/lib/storage"

type Params = { params: Promise<{ token: string }> }

const presignSchema = z.object({ fileName: z.string().max(255), contentType: z.string(), fileSize: z.number().int().positive() })

/** Upload URL for an invoice PDF, only for a valid portal token. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { token } = await params
  const supplier = await supplierByToken(token)
  if (!supplier) return NextResponse.json({ error: "Not found" }, { status: 404 })
  if (!isStorageConfigured()) return NextResponse.json({ error: "File uploads aren't available right now. Submit the invoice without the file and email it instead." }, { status: 503 })
  const { fileName, contentType, fileSize } = presignSchema.parse(await request.json())
  const key = buildStorageKey(supplier.orgId, "SupplierPortalInvoice", supplier.id, fileName)
  try {
    const { uploadUrl, publicUrl } = await getPresignedUploadUrl(key, contentType, fileSize)
    return NextResponse.json({ uploadUrl, publicUrl, fileName })
  } catch (error) {
    if (error instanceof UploadValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
})
