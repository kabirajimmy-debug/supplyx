import { integrationRoute } from "@/lib/integrations/auth"
import { tenantDb } from "@/lib/tenant-db"

/** Connection test: confirms the key works and says which organization and scopes it carries. */
export const GET = integrationRoute(null, async ({ orgId, apiKeyName, scopes }) => {
  const org = await tenantDb(orgId).organization.findUnique({ where: { id: orgId }, select: { id: true, name: true } })
  return { ok: true, organization: org, apiKey: { name: apiKeyName, scopes }, serverTime: new Date().toISOString() }
})
