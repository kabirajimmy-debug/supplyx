import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { getCurrentSession, loadSessionUser } from "@/lib/session"
import { SYSTEM_ROLE_PERMISSIONS } from "@/lib/rbac"
import { resolveOrgAccessState, restrictedMessage, hasEntitlement, type OrgWithPlan } from "@/lib/entitlements"

export class ApiAuthError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/**
 * The API-route equivalent of requireOrgSession() — throws ApiAuthError
 * (caught by withApiErrors) instead of redirecting, since a route handler
 * must return JSON, never an HTML redirect.
 */
export async function requireApiSession() {
  const session = await getCurrentSession()
  if (!session) throw new ApiAuthError("Not authenticated", 401)

  const user = await loadSessionUser(session.user.id)

  if (!user || !user.orgId || !user.org) throw new ApiAuthError("No organization", 403)
  if (user.status !== "active") throw new ApiAuthError("Account suspended", 403)
  // Carrier-portal accounts are scoped to /api/v1/carrier-portal/* only —
  // see requireCarrierSession() in lib/carrier-auth.ts. Blocking them here,
  // at the single entry point every other /api/v1/* route shares, is what
  // actually enforces that boundary rather than relying on each route to
  // remember to check.
  if (user.carrierId) throw new ApiAuthError("Not authorized", 403)

  const accessState = resolveOrgAccessState(user.org.status, user.org.opsAccessUntil)
  if (accessState === "pending") throw new ApiAuthError("Organization registration is pending approval", 403)
  if (accessState === "restricted") {
    throw new ApiAuthError(restrictedMessage(user.org), 403)
  }

  const permissions = user.role
    ? user.role.permissions.length > 0
      ? user.role.permissions
      : (SYSTEM_ROLE_PERMISSIONS[user.role.name] ?? [])
    : []

  return { session, user, orgId: user.orgId, org: user.org, role: user.role, permissions }
}

/**
 * SupplyX AI's entitlement boundary — every /api/v1/ai/* route calls this
 * after requireApiSession(). Reuses the existing "advisor" module key
 * (already gating /dashboard/advisor and its sidebar entry) rather than
 * inventing a parallel key: one plan-level AI entitlement matches the
 * granularity the rest of the app enforces today. Frontend hiding the chat
 * panel is not sufficient on its own — this is the actual enforcement.
 */
export function requireAiEntitlement(org: OrgWithPlan) {
  if (!org.subscriptionPlan) return // no plan assigned means no module gating at all yet, same rule app/dashboard/layout.tsx uses
  if (!hasEntitlement(org, "advisor")) {
    throw new ApiAuthError("AI features aren't included in your plan", 403)
  }
}

/** A business-rule refusal whose message is safe and useful to show the user (e.g. "someone else must approve this"). */
export class ApiUserError extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message)
  }
}

/** Wraps a route handler so ApiAuthError and unexpected errors become clean JSON responses. */
export function withApiErrors<T extends unknown[]>(
  handler: (...args: T) => Promise<Response>
) {
  return async (...args: T): Promise<Response> => {
    try {
      return await handler(...args)
    } catch (error) {
      if (error instanceof ApiAuthError || error instanceof ApiUserError) {
        return NextResponse.json({ error: error.message }, { status: error.status })
      }
      if (error instanceof ZodError) {
        return NextResponse.json({ error: "Invalid request", issues: error.issues }, { status: 400 })
      }
      console.error(error)
      return NextResponse.json({ error: "Internal server error" }, { status: 500 })
    }
  }
}
