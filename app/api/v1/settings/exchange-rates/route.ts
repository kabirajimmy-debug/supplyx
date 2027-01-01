import { NextRequest, NextResponse } from "next/server"
import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { latestRates } from "@/lib/exchange-rates"
import { exchangeRateSchema } from "@/lib/validations/commerce"
import { PERMISSIONS } from "@/lib/rbac"

/** Latest rate per currency into the organization's base currency. */
export const GET = withApiErrors(async () => {
  const { orgId, org } = await requireApiSession()
  const rates = await latestRates(orgId, org.currency)
  return NextResponse.json({ baseCurrency: org.currency, rates })
})

/** Record a manual rate (for currencies the automatic feed doesn't cover, or to override it). */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, org, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)
  const data = exchangeRateSchema.parse(await request.json())
  const currency = data.currency.toUpperCase()
  if (currency === org.currency) {
    return NextResponse.json({ error: `${currency} is your base currency; its rate is always 1.` }, { status: 400 })
  }
  const rateDate = new Date(`${data.rateDate.slice(0, 10)}T00:00:00Z`)
  const rate = await tenantDb(orgId).exchangeRate.upsert({
    where: { orgId_currency_baseCurrency_rateDate: { orgId, currency, baseCurrency: org.currency, rateDate } },
    create: { orgId, currency, baseCurrency: org.currency, rate: data.rate, rateDate, source: "MANUAL" },
    update: { rate: data.rate, source: "MANUAL" },
  })
  await logAudit({ orgId, userId: user.id, action: "upsert", entityType: "ExchangeRate", entityId: rate.id, after: rate })
  return NextResponse.json(rate, { status: 201 })
})
