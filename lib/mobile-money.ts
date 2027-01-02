import { randomUUID } from "node:crypto"
import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { ApiUserError } from "@/lib/api-auth"
import { decryptSecret } from "@/lib/secrets"
import { refreshSalesInvoiceStatus } from "@/lib/sales"
import { logAudit } from "@/lib/audit"
import { round2 } from "@/lib/commerce"

/**
 * Mobile money collections: ask a customer to approve a payment on their
 * phone (MTN MoMo "request to pay", Airtel Money "USSD push"). Built to the
 * providers' published collection APIs but untested without merchant
 * credentials; try the sandbox first. A payment is only recorded after
 * SupplyX itself confirms the status with the provider; callback bodies are
 * never trusted on their own.
 */

export type Provider = "MTN_MOMO" | "AIRTEL_MONEY"
export const PROVIDERS: { value: Provider; label: string; sandboxUrl: string; productionUrl: string }[] = [
  { value: "MTN_MOMO", label: "MTN Mobile Money", sandboxUrl: "https://sandbox.momodeveloper.mtn.com", productionUrl: "https://proxy.momoapi.mtn.com" },
  { value: "AIRTEL_MONEY", label: "Airtel Money", sandboxUrl: "https://openapiuat.airtel.africa", productionUrl: "https://openapi.airtel.africa" },
]

interface MtnSecrets {
  apiUser: string
  apiKey: string
  subscriptionKey: string
}
interface AirtelSecrets {
  clientId: string
  clientSecret: string
}
type Settings = { provider: string; environment: string; baseUrl: string | null; targetEnvironment: string | null; country: string | null; currency: string | null; secrets: string | null }

const baseUrlOf = (s: Settings) => (s.baseUrl || (PROVIDERS.find((p) => p.value === s.provider)?.[s.environment === "PRODUCTION" ? "productionUrl" : "sandboxUrl"] ?? "")).replace(/\/$/, "")

/** International MSISDN digits (e.g. 256772123456) from what staff type. */
export function normaliseMsisdn(input: string, country = "UG") {
  const digits = input.replace(/\D/g, "")
  const cc = country === "UG" ? "256" : country === "KE" ? "254" : country === "TZ" ? "255" : country === "RW" ? "250" : ""
  if (cc && digits.startsWith("0")) return cc + digits.slice(1)
  if (cc && digits.length === 9) return cc + digits
  return digits
}

async function fetchJson(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  return { ok: res.ok, status: res.status, body: body as Record<string, unknown> | null }
}

/* ------------------------------- MTN MoMo -------------------------------- */

async function mtnToken(s: Settings, k: MtnSecrets) {
  const r = await fetchJson(`${baseUrlOf(s)}/collection/token/`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${k.apiUser}:${k.apiKey}`).toString("base64")}`, "Ocp-Apim-Subscription-Key": k.subscriptionKey },
  })
  const token = (r.body as { access_token?: string } | null)?.access_token
  if (!r.ok || !token) throw new ApiUserError(`MTN MoMo rejected the credentials (HTTP ${r.status})`, 502)
  return token
}

async function mtnRequest(s: Settings, k: MtnSecrets, ref: string, p: { amount: number; currency: string; msisdn: string; externalId: string; note: string }) {
  const token = await mtnToken(s, k)
  const r = await fetchJson(`${baseUrlOf(s)}/collection/v1_0/requesttopay`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "X-Reference-Id": ref,
      "X-Target-Environment": s.targetEnvironment || "sandbox",
      "Ocp-Apim-Subscription-Key": k.subscriptionKey,
      "Content-Type": "application/json",
      // MTN only calls back to an https host registered for the API user.
      ...(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ? { "X-Callback-Url": `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/webhooks/mobile-money/mtn?ref=${ref}` } : {}),
    },
    body: JSON.stringify({ amount: String(p.amount), currency: p.currency, externalId: p.externalId, payer: { partyIdType: "MSISDN", partyId: p.msisdn }, payerMessage: p.note.slice(0, 160), payeeNote: p.note.slice(0, 160) }),
  })
  if (r.status !== 202 && !r.ok) throw new ApiUserError(`MTN MoMo didn't accept the request (HTTP ${r.status}${r.body && typeof r.body === "object" && "message" in r.body ? `: ${String(r.body.message)}` : ""})`, 502)
}

async function mtnStatus(s: Settings, k: MtnSecrets, ref: string) {
  const token = await mtnToken(s, k)
  const r = await fetchJson(`${baseUrlOf(s)}/collection/v1_0/requesttopay/${ref}`, {
    headers: { Authorization: `Bearer ${token}`, "X-Target-Environment": s.targetEnvironment || "sandbox", "Ocp-Apim-Subscription-Key": k.subscriptionKey },
  })
  if (!r.ok || !r.body) throw new ApiUserError(`Couldn't get the status from MTN MoMo (HTTP ${r.status})`, 502)
  const b = r.body as { status?: string; financialTransactionId?: string; reason?: string | { message?: string }; amount?: string; currency?: string }
  const status = b.status === "SUCCESSFUL" ? "SUCCESSFUL" : b.status === "FAILED" || b.status === "REJECTED" || b.status === "TIMEOUT" ? "FAILED" : "PENDING"
  return { status, providerTxnId: b.financialTransactionId ?? null, reason: typeof b.reason === "string" ? b.reason : (b.reason?.message ?? null), amount: b.amount ? Number(b.amount) : null, currency: b.currency ?? null }
}

/* ------------------------------ Airtel Money ----------------------------- */

async function airtelToken(s: Settings, k: AirtelSecrets) {
  const r = await fetchJson(`${baseUrlOf(s)}/auth/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "*/*" },
    body: JSON.stringify({ client_id: k.clientId, client_secret: k.clientSecret, grant_type: "client_credentials" }),
  })
  const token = (r.body as { access_token?: string } | null)?.access_token
  if (!r.ok || !token) throw new ApiUserError(`Airtel Money rejected the credentials (HTTP ${r.status})`, 502)
  return token
}

const airtelHeaders = (token: string, s: Settings) => ({ Authorization: `Bearer ${token}`, "X-Country": s.country || "UG", "X-Currency": s.currency || "UGX", "Content-Type": "application/json", Accept: "*/*" })

async function airtelRequest(s: Settings, k: AirtelSecrets, ref: string, p: { amount: number; currency: string; msisdn: string; externalId: string }) {
  const token = await airtelToken(s, k)
  const cc = s.country === "UG" ? "256" : ""
  const local = cc && p.msisdn.startsWith(cc) ? p.msisdn.slice(cc.length) : p.msisdn
  const r = await fetchJson(`${baseUrlOf(s)}/merchant/v1/payments/`, {
    method: "POST",
    headers: airtelHeaders(token, s),
    body: JSON.stringify({ reference: p.externalId.slice(0, 64), subscriber: { country: s.country || "UG", currency: p.currency, msisdn: local }, transaction: { amount: p.amount, country: s.country || "UG", currency: p.currency, id: ref } }),
  })
  const st = (r.body as { status?: { success?: boolean; message?: string } } | null)?.status
  if (!r.ok || st?.success === false) throw new ApiUserError(`Airtel Money didn't accept the request${st?.message ? `: ${st.message}` : ` (HTTP ${r.status})`}`, 502)
}

async function airtelStatus(s: Settings, k: AirtelSecrets, ref: string) {
  const token = await airtelToken(s, k)
  const r = await fetchJson(`${baseUrlOf(s)}/standard/v1/payments/${ref}`, { headers: airtelHeaders(token, s) })
  if (!r.ok || !r.body) throw new ApiUserError(`Couldn't get the status from Airtel Money (HTTP ${r.status})`, 502)
  const t = (r.body as { data?: { transaction?: { status?: string; airtel_money_id?: string; message?: string } } }).data?.transaction
  const status = t?.status === "TS" ? "SUCCESSFUL" : t?.status === "TF" || t?.status === "TE" ? "FAILED" : "PENDING"
  return { status, providerTxnId: t?.airtel_money_id ?? null, reason: t?.message ?? null, amount: null as number | null, currency: null as string | null }
}

/* --------------------------------- Flow ---------------------------------- */

async function settingsFor(orgId: string, provider: Provider) {
  const s = await tenantDb(orgId).paymentIntegration.findFirst({ where: { provider } })
  if (!s?.enabled) throw new ApiUserError(`${PROVIDERS.find((p) => p.value === provider)?.label ?? provider} isn't set up. Add it in Settings › Integrations.`, 400)
  const secrets = decryptSecret<MtnSecrets & AirtelSecrets>(s.secrets)
  if (!secrets) throw new ApiUserError("The saved credentials can't be read. Enter them again in Settings › Integrations.", 400)
  return { s, secrets }
}

export async function requestMobileMoneyPayment(orgId: string, user: { id: string; name: string | null }, invoiceId: string, input: { provider: Provider; msisdn: string; amount: number }) {
  const db = tenantDb(orgId)
  const inv = await db.salesInvoice.findUnique({ where: { id: invoiceId }, include: { creditNotes: { where: { status: { in: ["ISSUED", "PAID", "PARTIALLY_PAID"] } } } } })
  if (!inv) throw new ApiUserError("Invoice not found", 404)
  if (inv.type !== "INVOICE" || !["ISSUED", "PARTIALLY_PAID"].includes(inv.status)) throw new ApiUserError("Only an issued, unpaid invoice can be paid", 400)
  const outstanding = round2(Number(inv.total) - inv.creditNotes.reduce((s, c) => s + Number(c.total), 0) - Number(inv.amountPaid))
  if (input.amount > outstanding + 0.005) throw new ApiUserError(`That's more than the ${outstanding} ${inv.currency} outstanding`, 400)
  const { s, secrets } = await settingsFor(orgId, input.provider)
  if (s.environment === "PRODUCTION" && s.currency && s.currency !== inv.currency) throw new ApiUserError(`This wallet collects ${s.currency}; the invoice is in ${inv.currency}`, 400)
  const msisdn = normaliseMsisdn(input.msisdn, s.country ?? "UG")
  if (msisdn.length < 10) throw new ApiUserError("Enter the customer's full phone number", 400)

  const ref = randomUUID()
  // MTN's sandbox only takes EUR; real wallets take the local currency.
  const currency = input.provider === "MTN_MOMO" && s.environment !== "PRODUCTION" ? "EUR" : inv.currency
  const amount = Math.round(input.amount * (currency === "UGX" ? 1 : 100)) / (currency === "UGX" ? 1 : 100)
  const note = `Invoice ${inv.invoiceNumber}`
  if (input.provider === "MTN_MOMO") await mtnRequest(s, secrets, ref, { amount, currency, msisdn, externalId: inv.invoiceNumber, note })
  else await airtelRequest(s, secrets, ref, { amount, currency, msisdn, externalId: inv.invoiceNumber })

  const req = await db.mobileMoneyRequest.create({
    data: { orgId, provider: input.provider, invoiceId, amount, currency, msisdn, referenceId: ref, requestedById: user.id, requestedByName: user.name },
  })
  await logAudit({ orgId, userId: user.id, action: "mobile_money_request", entityType: "SalesInvoice", entityId: invoiceId, after: { id: req.id, provider: input.provider, amount, currency } })
  return req
}

/**
 * Asks the provider for the current status and, the first time it shows
 * SUCCESSFUL, records the customer payment. Safe to call repeatedly (from
 * the Refresh button, the callback or a poll).
 */
export async function confirmMobileMoneyRequest(orgId: string, requestId: string) {
  const db = tenantDb(orgId)
  const req = await db.mobileMoneyRequest.findUnique({ where: { id: requestId } })
  if (!req) throw new ApiUserError("Payment request not found", 404)
  if (req.status !== "PENDING") return req
  const { s, secrets } = await settingsFor(orgId, req.provider as Provider)
  const st = req.provider === "MTN_MOMO" ? await mtnStatus(s, secrets, req.referenceId) : await airtelStatus(s, secrets, req.referenceId)
  if (st.status === "PENDING") return req
  if (st.status === "FAILED") return db.mobileMoneyRequest.update({ where: { id: req.id }, data: { status: "FAILED", reason: st.reason, completedAt: new Date() } })
  if (st.amount != null && Math.abs(st.amount - Number(req.amount)) > 0.005) {
    return db.mobileMoneyRequest.update({ where: { id: req.id }, data: { status: "FAILED", reason: `Provider reports ${st.amount} ${st.currency ?? ""}, not ${Number(req.amount)}; not recorded`, completedAt: new Date() } })
  }

  // Claim the request first so two confirmations can't both record a payment.
  const claimed = await db.mobileMoneyRequest.updateMany({ where: { id: req.id, status: "PENDING" }, data: { status: "SUCCESSFUL", providerTxnId: st.providerTxnId, completedAt: new Date() } })
  if (claimed.count === 0) return db.mobileMoneyRequest.findUnique({ where: { id: req.id } })
  // Sandbox money isn't real: never mark a real invoice paid from a test.
  if (s.environment !== "PRODUCTION") return db.mobileMoneyRequest.update({ where: { id: req.id }, data: { reason: "Sandbox test succeeded; no payment recorded" } })
  const inv = await db.salesInvoice.findUnique({ where: { id: req.invoiceId }, select: { currency: true } })
  const payment = await db.customerPayment.create({
    data: {
      orgId,
      invoiceId: req.invoiceId,
      amount: req.amount,
      currency: inv?.currency ?? req.currency,
      paidAt: new Date(),
      method: "MOBILE_MONEY",
      reference: st.providerTxnId ?? req.referenceId,
      notes: `${PROVIDERS.find((p) => p.value === req.provider)?.label} from ${req.msisdn}`,
      recordedByName: "Mobile money",
    },
  })
  await refreshSalesInvoiceStatus(orgId, req.invoiceId)
  return db.mobileMoneyRequest.update({ where: { id: req.id }, data: { paymentId: payment.id } })
}

/** Callback from the provider: look up our request by its reference, then confirm with the provider (never trust the body). */
export async function handleMobileMoneyCallback(referenceId: string) {
  const req = await prisma.mobileMoneyRequest.findUnique({ where: { referenceId }, select: { id: true, orgId: true } })
  if (!req) return null
  return confirmMobileMoneyRequest(req.orgId, req.id)
}
