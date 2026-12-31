import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { generateApiKey } from "@/lib/integrations/auth"
import { API_SCOPE_KEYS } from "@/lib/integrations/scopes"
import { PERMISSIONS } from "@/lib/rbac"
import { tenantDb } from "@/lib/tenant-db"

const MAX_ACTIVE_KEYS = 50

const KEY_SELECT = {
  id: true,
  name: true,
  prefix: true,
  scopes: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
  lastUsedAt: true,
  createdBy: { select: { name: true } },
} as const

/** The organization's integration API keys. Secrets are never returned — only the display prefix. */
export const GET = withApiErrors(async () => {
  const { orgId, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)
  const keys = await tenantDb(orgId).apiKey.findMany({ orderBy: { createdAt: "desc" }, select: KEY_SELECT })
  return NextResponse.json({ keys })
})

const createSchema = z.object({
  name: z.string().trim().min(2, "Give the key a name").max(60),
  scopes: z.array(z.enum(API_SCOPE_KEYS as [string, ...string[]])).min(1, "Choose at least one permission"),
  /** Days until the key stops working; omit for a key that does not expire. */
  expiresInDays: z.number().int().min(1).max(3650).optional(),
})

/** Create a key. The full secret is in this response only — it cannot be shown again. */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)

  const input = createSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const active = await db.apiKey.count({ where: { revokedAt: null } })
  if (active >= MAX_ACTIVE_KEYS) throw new ApiAuthError(`An organization can have at most ${MAX_ACTIVE_KEYS} active API keys — revoke one first`, 409)

  const { key, prefix, keyHash } = generateApiKey()
  const created = await db.apiKey.create({
    data: {
      orgId,
      name: input.name,
      prefix,
      keyHash,
      scopes: [...new Set(input.scopes)],
      createdById: user.id,
      expiresAt: input.expiresInDays ? new Date(Date.now() + input.expiresInDays * 86_400_000) : null,
    },
    select: KEY_SELECT,
  })
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "ApiKey", entityId: created.id, after: { name: created.name, scopes: created.scopes, expiresAt: created.expiresAt } })

  return NextResponse.json({ key: created, secret: key }, { status: 201 })
})
