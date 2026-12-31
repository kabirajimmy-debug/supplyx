/** OPSVision (ops-vision.com) settings, shared by the auth config and the sign-in pages. */
export const OPSVISION_PROVIDER = "opsvision"
/** SupplyX's name in OPSVision's list of apps a company may use. */
export const OPS_APP = "SUPPLYX"
export const OPS_CLAIM = "https://ops-vision.com/claims"

export const opsvisionUrl = (process.env.OPSVISION_URL || "https://www.ops-vision.com").replace(/\/$/, "")
/** Server-to-server calls (token, userinfo) may use another address, e.g. OPSVision's vercel.app one. */
export const opsvisionApiUrl = (process.env.OPSVISION_API_URL || opsvisionUrl).replace(/\/$/, "")
export const opsBillingUrl = `${opsvisionUrl}/billing`
export const opsvisionConfigured = Boolean(process.env.OPSVISION_CLIENT_ID && process.env.OPSVISION_CLIENT_SECRET)

export type OpsClaims = {
  tenant: { id: string; name: string; slug: string } | null
  role: string | null
  apps: string[]
  accessUntil: string | null
}

export function parseOpsClaims(payload: unknown): OpsClaims | null {
  if (!payload || typeof payload !== "object") return null
  const raw = (payload as Record<string, unknown>)[OPS_CLAIM]
  if (!raw || typeof raw !== "object") return null
  const c = raw as Record<string, unknown>
  const t = c.tenant as Record<string, unknown> | null | undefined
  return {
    tenant: t && typeof t.id === "string" && typeof t.name === "string" ? { id: t.id, name: t.name, slug: typeof t.slug === "string" ? t.slug : "" } : null,
    role: typeof c.role === "string" ? c.role : null,
    apps: Array.isArray(c.apps) ? c.apps.filter((a): a is string => typeof a === "string") : [],
    accessUntil: typeof c.accessUntil === "string" ? c.accessUntil : null,
  }
}

/** Whether OPSVision lets this company use SupplyX right now. */
export function isOpsAccessOpen(claims: OpsClaims | null, now = new Date()): claims is OpsClaims & { tenant: NonNullable<OpsClaims["tenant"]> } {
  if (!claims?.tenant || !claims.apps.includes(OPS_APP)) return false
  if (claims.accessUntil && new Date(claims.accessUntil) <= now) return false
  return true
}
