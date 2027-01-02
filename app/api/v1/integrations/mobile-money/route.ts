import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { requireOrgAdmin } from "@/lib/integration-access"
import { canStoreSecrets, encryptSecret } from "@/lib/secrets"

const callbackUrl = (request: NextRequest, provider: string) => `${process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin}/api/v1/webhooks/mobile-money/${provider === "MTN_MOMO" ? "mtn" : "airtel"}`

/** Settings per provider. Credentials are never returned, only whether they are saved. */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const rows = await tenantDb(orgId).paymentIntegration.findMany()
  return NextResponse.json({
    canStoreSecrets: canStoreSecrets(),
    integrations: ["MTN_MOMO", "AIRTEL_MONEY"].map((provider) => {
      const r = rows.find((x) => x.provider === provider)
      return {
        provider,
        enabled: r?.enabled ?? false,
        environment: r?.environment ?? "SANDBOX",
        baseUrl: r?.baseUrl ?? null,
        targetEnvironment: r?.targetEnvironment ?? null,
        country: r?.country ?? "UG",
        currency: r?.currency ?? "UGX",
        hasCredentials: !!r?.secrets,
        callbackUrl: callbackUrl(request, provider),
      }
    }),
  })
})

const schema = z.object({
  provider: z.enum(["MTN_MOMO", "AIRTEL_MONEY"]),
  enabled: z.boolean(),
  environment: z.enum(["SANDBOX", "PRODUCTION"]),
  baseUrl: z.string().trim().url().max(300).optional().nullable().or(z.literal("")),
  targetEnvironment: z.string().trim().max(60).optional().nullable(),
  country: z.string().trim().length(2).optional().nullable(),
  currency: z.string().trim().length(3).optional().nullable(),
  credentials: z
    .object({ apiUser: z.string().trim().max(200).optional(), apiKey: z.string().trim().max(500).optional(), subscriptionKey: z.string().trim().max(500).optional(), clientId: z.string().trim().max(500).optional(), clientSecret: z.string().trim().max(500).optional() })
    .optional()
    .nullable(),
})

export const PUT = withApiErrors(async (request: NextRequest) => {
  const session = await requireApiSession()
  requireOrgAdmin(session)
  const d = schema.parse(await request.json())
  const db = tenantDb(session.orgId)
  const existing = await db.paymentIntegration.findFirst({ where: { provider: d.provider } })
  let secrets = existing?.secrets ?? null
  const c = d.credentials
  if (c && Object.values(c).some(Boolean)) {
    const complete = d.provider === "MTN_MOMO" ? c.apiUser && c.apiKey && c.subscriptionKey : c.clientId && c.clientSecret
    if (!complete) return NextResponse.json({ error: d.provider === "MTN_MOMO" ? "Enter the API user, API key and subscription key together" : "Enter the client ID and client secret together" }, { status: 400 })
    if (!canStoreSecrets()) return NextResponse.json({ error: "Set INTEGRATION_ENCRYPTION_KEY on the server before saving credentials" }, { status: 503 })
    secrets = encryptSecret(d.provider === "MTN_MOMO" ? { apiUser: c.apiUser, apiKey: c.apiKey, subscriptionKey: c.subscriptionKey } : { clientId: c.clientId, clientSecret: c.clientSecret })
  }
  if (d.enabled && !secrets) return NextResponse.json({ error: "Save the credentials before turning it on" }, { status: 400 })
  const data = { enabled: d.enabled, environment: d.environment, baseUrl: d.baseUrl || null, targetEnvironment: d.targetEnvironment || null, country: (d.country || "UG").toUpperCase(), currency: (d.currency || "UGX").toUpperCase(), secrets }
  const saved = existing
    ? await db.paymentIntegration.update({ where: { id: existing.id }, data })
    : await db.paymentIntegration.create({ data: { orgId: session.orgId, provider: d.provider, ...data } })
  await logAudit({ orgId: session.orgId, userId: session.user.id, action: "update", entityType: "PaymentIntegration", entityId: saved.id, after: { provider: d.provider, enabled: d.enabled, environment: d.environment, credentialsChanged: secrets !== existing?.secrets } })
  return NextResponse.json({ ok: true })
})
