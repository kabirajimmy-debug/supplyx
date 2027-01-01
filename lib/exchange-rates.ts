import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"

/**
 * Exchange rates: 1 unit of `currency` = `rate` units of `baseCurrency`
 * (the organization's base currency). Rates are stored per day so every
 * document can be converted at the rate of its own date.
 *
 * Automatic rates come from the European Central Bank reference rates via
 * frankfurter.dev (free, no key). The ECB covers ~30 major currencies; any
 * other currency (UGX, KES, NGN...) is entered manually.
 */

const ECB_URL = "https://api.frankfurter.dev/v1/latest"

export class UnsupportedBaseCurrencyError extends Error {}

/** Fetch today's ECB rates for a base currency, as "1 unit of X = n base". */
export async function fetchEcbRates(baseCurrency: string): Promise<{ date: string; rates: Record<string, number> }> {
  const res = await fetch(`${ECB_URL}?base=${encodeURIComponent(baseCurrency)}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" })
  if (res.status === 404 || res.status === 422) {
    throw new UnsupportedBaseCurrencyError(`Automatic rates aren't available for ${baseCurrency}. Enter rates manually.`)
  }
  if (!res.ok) throw new Error(`Exchange rate service returned ${res.status}`)
  const body = (await res.json()) as { date: string; rates: Record<string, number> }
  const rates: Record<string, number> = {}
  // The service quotes "1 base = n X"; invert to store "1 X = n base".
  for (const [code, perBase] of Object.entries(body.rates)) {
    if (perBase > 0) rates[code] = 1 / perBase
  }
  return { date: body.date, rates }
}

/** Store the latest ECB rates for one organization. Returns how many rates were saved. */
export async function refreshOrgRates(orgId: string): Promise<{ saved: number; date: string }> {
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { currency: true } })
  if (!org) throw new Error("Organization not found")
  const { date, rates } = await fetchEcbRates(org.currency)
  return saveRates(orgId, org.currency, date, rates, "ECB")
}

async function saveRates(orgId: string, baseCurrency: string, date: string, rates: Record<string, number>, source: string) {
  const db = tenantDb(orgId)
  const rateDate = new Date(`${date}T00:00:00Z`)
  let saved = 0
  for (const [currency, rate] of Object.entries(rates)) {
    await db.exchangeRate.upsert({
      where: { orgId_currency_baseCurrency_rateDate: { orgId, currency, baseCurrency, rateDate } },
      create: { orgId, currency, baseCurrency, rate, rateDate, source },
      update: { rate, source },
    })
    saved++
  }
  return { saved, date }
}

/**
 * Daily job: refresh rates for every active organization. Fetches once per
 * distinct base currency. Organizations whose base currency the ECB doesn't
 * cover are skipped (they use manual rates).
 */
export async function refreshAllOrgRates() {
  const orgs = await prisma.organization.findMany({ where: { status: "ACTIVE" }, select: { id: true, currency: true } })
  const byBase = new Map<string, string[]>()
  for (const o of orgs) byBase.set(o.currency, [...(byBase.get(o.currency) ?? []), o.id])

  const result = { organizations: 0, rates: 0, skippedBases: [] as string[] }
  for (const [base, orgIds] of byBase) {
    let fetched: Awaited<ReturnType<typeof fetchEcbRates>>
    try {
      fetched = await fetchEcbRates(base)
    } catch (error) {
      if (error instanceof UnsupportedBaseCurrencyError) {
        result.skippedBases.push(base)
        continue
      }
      throw error
    }
    for (const orgId of orgIds) {
      const { saved } = await saveRates(orgId, base, fetched.date, fetched.rates, "ECB")
      result.organizations++
      result.rates += saved
    }
  }
  return result
}

/**
 * Rate to convert `currency` into the organization's base currency on a
 * date: the most recent stored rate on or before that date (or the earliest
 * after it, if none before). 1 when the currencies match, null when unknown.
 */
export async function getRate(orgId: string, currency: string, baseCurrency: string, onDate: Date = new Date()): Promise<number | null> {
  if (!currency || currency === baseCurrency) return 1
  const db = tenantDb(orgId)
  const before = await db.exchangeRate.findFirst({
    where: { currency, baseCurrency, rateDate: { lte: onDate } },
    orderBy: { rateDate: "desc" },
    select: { rate: true },
  })
  if (before) return Number(before.rate)
  const after = await db.exchangeRate.findFirst({
    where: { currency, baseCurrency },
    orderBy: { rateDate: "asc" },
    select: { rate: true },
  })
  return after ? Number(after.rate) : null
}

/** Latest rate for each currency, for the settings screen and client-side previews. */
export async function latestRates(orgId: string, baseCurrency: string) {
  const rows = await tenantDb(orgId).exchangeRate.findMany({
    where: { baseCurrency },
    orderBy: [{ currency: "asc" }, { rateDate: "desc" }],
    distinct: ["currency"],
    select: { id: true, currency: true, rate: true, rateDate: true, source: true },
  })
  return rows.map((r) => ({ ...r, rate: Number(r.rate) }))
}
