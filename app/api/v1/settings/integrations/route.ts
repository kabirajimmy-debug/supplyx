import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { integrationSettingsSchema } from "@/lib/validations/logistics"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const settings = await tenantDb(orgId).integrationSettings.findMany({ orderBy: { provider: "asc" } })
  return NextResponse.json({ settings })
})

/**
 * Upserts one provider's config by (orgId, provider). This only stores
 * credentials for a future connection — no code in this app currently
 * makes a live call to any customs authority system with these values.
 */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = integrationSettingsSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.integrationSettings.findFirst({ where: { provider: data.provider } })

  const fields = {
    label: data.label || null,
    apiEndpoint: data.apiEndpoint || null,
    apiKey: data.apiKey || null,
    enabled: data.enabled,
    notes: data.notes || null,
  }

  const setting = before
    ? await db.integrationSettings.update({ where: { id: before.id }, data: fields })
    : await db.integrationSettings.create({ data: { orgId, provider: data.provider, ...fields } })

  await logAudit({
    orgId,
    userId: user.id,
    action: before ? "update" : "create",
    entityType: "IntegrationSettings",
    entityId: setting.id,
    before,
    after: setting,
  })

  return NextResponse.json(setting)
})
