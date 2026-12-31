import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

// Lazy + optional, same reasoning as lib/cache.ts and lib/email.tsx: a
// missing R2 credential should break only the actual upload call, not crash
// every route that imports this module.
function getR2Client(): S3Client | null {
  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  if (!accountId || !accessKeyId || !secretAccessKey) return null

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  })
}

export function isStorageConfigured() {
  return !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME)
}

// Every content type this app has a real use for (business documents, proof-
// of-delivery/damage photos, signatures) — everything else is refused. This
// specifically excludes anything a browser would execute or render as active
// content if fetched directly from the public bucket URL (text/html,
// */javascript, image/svg+xml — SVG can carry embedded <script>), which is
// the actual risk of an unrestricted content-type on a presigned upload:
// without this, any authenticated user could request a URL to upload
// something that behaves like a stored-XSS payload when its public link is
// later opened.
const ALLOWED_UPLOAD_CONTENT_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
])

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024 // 25 MB — generous for documents/photos, not for arbitrary large blobs

export class UploadValidationError extends Error {}

/**
 * Returns a presigned PUT URL the browser can upload directly to, plus the
 * public URL the file will be reachable at afterwards (R2_PUBLIC_URL must be
 * a public bucket domain or custom domain configured in Cloudflare).
 */
export async function getPresignedUploadUrl(key: string, contentType: string, contentLength?: number) {
  if (!ALLOWED_UPLOAD_CONTENT_TYPES.has(contentType)) {
    throw new UploadValidationError(`File type "${contentType}" isn't allowed. Upload a PDF, Word/Excel document, CSV, or image instead.`)
  }
  if (contentLength != null && contentLength > MAX_UPLOAD_BYTES) {
    throw new UploadValidationError(`File is too large — the limit is ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`)
  }

  const client = getR2Client()
  if (!client) throw new Error("File storage is not configured (missing R2 env vars)")

  const bucket = process.env.R2_BUCKET_NAME!
  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: contentLength })
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 })
  const publicUrl = `${process.env.R2_PUBLIC_URL}/${key}`

  return { uploadUrl, publicUrl }
}

export function buildStorageKey(orgId: string, entityType: string, entityId: string, fileName: string) {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_")
  return `${orgId}/${entityType}/${entityId}/${Date.now()}-${safeName}`
}
