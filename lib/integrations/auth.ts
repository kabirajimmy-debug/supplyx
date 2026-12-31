import { createHash, randomBytes } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { ZodError } from "zod"

import { prisma } from "@/lib/prisma"
import { redis } from "@/lib/cache"
import { resolveOrgAccessState } from "@/lib/entitlements"
import { API_KEY_PREFIX, RATE_LIMIT_PER_MINUTE, type ApiScope } from "@/lib/integrations/scopes"

/**
 * Authentication for the integration API (/api/integrations/v1/*).
 *
 * External systems — IoT gateways, ERPs, carrier platforms, scripts —
 * authenticate with an organization API key sent as
 * `Authorization: Bearer sx_live_…`. A key belongs to exactly one
 * organization, carries a list of scopes, and is stored only as a SHA-256
 * hash. Browser sessions are never accepted here, and API keys are never
 * accepted by the app's internal /api/v1/* routes.
 */

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex")
}

/** A new secret. `prefix` is the part that is safe to store and display. */
export function generateApiKey() {
  const key = `${API_KEY_PREFIX}${randomBytes(24).toString("base64url")}`
  return { key, prefix: key.slice(0, API_KEY_PREFIX.length + 6), keyHash: hashApiKey(key) }
}

export class IntegrationApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers?: Record<string, string>
  ) {
    super(message)
  }
}

export interface IntegrationContext {
  orgId: string
  apiKeyId: string
  apiKeyName: string
  scopes: string[]
}

// ---------------------------------------------------------------------------
// Rate limiting: fixed one-minute window per key. Redis when configured (so
// the limit holds across server instances), otherwise per-process memory.
// ---------------------------------------------------------------------------

const memoryWindows = new Map<string, { windowStart: number; count: number }>()

async function consumeRateLimit(apiKeyId: string): Promise<{ allowed: boolean; remaining: number; resetSeconds: number }> {
  const now = Date.now()
  const window = Math.floor(now / 60_000)
  const resetSeconds = 60 - Math.floor((now % 60_000) / 1000)
  let count: number
  if (redis) {
    const key = `ratelimit:integration:${apiKeyId}:${window}`
    try {
      count = await redis.incr(key)
      if (count === 1) await redis.expire(key, 90)
    } catch {
      return { allowed: true, remaining: RATE_LIMIT_PER_MINUTE, resetSeconds } // never fail a request because the limiter is down
    }
  } else {
    const entry = memoryWindows.get(apiKeyId)
    if (!entry || entry.windowStart !== window) {
      memoryWindows.set(apiKeyId, { windowStart: window, count: 1 })
      count = 1
      if (memoryWindows.size > 5000) for (const [k, v] of memoryWindows) if (v.windowStart !== window) memoryWindows.delete(k)
    } else {
      count = ++entry.count
    }
  }
  return { allowed: count <= RATE_LIMIT_PER_MINUTE, remaining: Math.max(0, RATE_LIMIT_PER_MINUTE - count), resetSeconds }
}

/**
 * Resolves the API key on a request, checks it is active, that its
 * organization is in good standing, that it holds `scope`, and that it is
 * within its rate limit. Throws IntegrationApiError otherwise.
 */
export async function requireApiKey(request: NextRequest, scope: ApiScope | null): Promise<IntegrationContext & { rateLimit: Record<string, string> }> {
  const header = request.headers.get("authorization") ?? ""
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : (request.headers.get("x-api-key") ?? "").trim()
  if (!token) {
    throw new IntegrationApiError(401, "missing_api_key", "Send your API key as: Authorization: Bearer <key>", { "WWW-Authenticate": 'Bearer realm="integration-api"' })
  }
  if (!token.startsWith(API_KEY_PREFIX)) throw new IntegrationApiError(401, "invalid_api_key", "This API key is not valid")

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(token) },
    select: { id: true, name: true, orgId: true, scopes: true, revokedAt: true, expiresAt: true, lastUsedAt: true, org: { select: { status: true, opsAccessUntil: true } } },
  })
  if (!apiKey) throw new IntegrationApiError(401, "invalid_api_key", "This API key is not valid")
  if (apiKey.revokedAt) throw new IntegrationApiError(401, "revoked_api_key", "This API key has been revoked")
  if (apiKey.expiresAt && apiKey.expiresAt.getTime() < Date.now()) throw new IntegrationApiError(401, "expired_api_key", "This API key has expired")
  if (resolveOrgAccessState(apiKey.org.status, apiKey.org.opsAccessUntil) !== "ok") {
    throw new IntegrationApiError(403, "organization_restricted", "This organization's access is currently restricted")
  }
  if (scope && !apiKey.scopes.includes(scope)) {
    throw new IntegrationApiError(403, "insufficient_scope", `This API key does not have the "${scope}" scope`)
  }

  const limit = await consumeRateLimit(apiKey.id)
  const rateLimit = {
    "X-RateLimit-Limit": String(RATE_LIMIT_PER_MINUTE),
    "X-RateLimit-Remaining": String(limit.remaining),
    "X-RateLimit-Reset": String(limit.resetSeconds),
  }
  if (!limit.allowed) {
    throw new IntegrationApiError(429, "rate_limited", `Rate limit of ${RATE_LIMIT_PER_MINUTE} requests per minute exceeded`, { ...rateLimit, "Retry-After": String(limit.resetSeconds) })
  }

  // "Last used" is for humans — one write a minute per key is plenty.
  if (!apiKey.lastUsedAt || Date.now() - apiKey.lastUsedAt.getTime() > 60_000) {
    void prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } }).catch(() => {})
  }

  return { orgId: apiKey.orgId, apiKeyId: apiKey.id, apiKeyName: apiKey.name, scopes: apiKey.scopes, rateLimit }
}

function errorBody(code: string, message: string, details?: unknown) {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } }
}

type RouteContext<P> = { params: Promise<P> }

/**
 * Wraps an integration route: authenticates the key for `scope`, runs the
 * handler, attaches rate-limit headers, and turns every failure into the
 * documented `{ error: { code, message } }` shape.
 */
export function integrationRoute<P = Record<string, never>>(
  scope: ApiScope | null,
  handler: (ctx: IntegrationContext & { request: NextRequest; params: P }) => Promise<unknown>
) {
  return async (request: NextRequest, routeContext: RouteContext<P>): Promise<Response> => {
    try {
      const { rateLimit, ...ctx } = await requireApiKey(request, scope)
      const params = (await routeContext.params) ?? ({} as P)
      const result = await handler({ ...ctx, request, params })
      const response = result instanceof Response ? result : NextResponse.json(result)
      for (const [name, value] of Object.entries(rateLimit)) response.headers.set(name, value)
      response.headers.set("Cache-Control", "no-store")
      return response
    } catch (error) {
      if (error instanceof IntegrationApiError) {
        return NextResponse.json(errorBody(error.code, error.message), { status: error.status, headers: error.headers })
      }
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }))
        return NextResponse.json(errorBody("invalid_request", "The request is not valid", details), { status: 400 })
      }
      if (error instanceof SyntaxError) {
        return NextResponse.json(errorBody("invalid_json", "The request body is not valid JSON"), { status: 400 })
      }
      console.error("[integration-api]", error)
      return NextResponse.json(errorBody("internal_error", "Something went wrong on our side"), { status: 500 })
    }
  }
}

export const notFound = (what: string) => new IntegrationApiError(404, "not_found", `${what} not found`)
