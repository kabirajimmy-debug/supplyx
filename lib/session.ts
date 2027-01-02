import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { SYSTEM_ROLE_PERMISSIONS } from "@/lib/rbac"
import { resolveOrgAccessState, restrictedMessage } from "@/lib/entitlements"

type SessionUser = Awaited<ReturnType<typeof querySessionUser>>

function querySessionUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    // The document logo can be hundreds of KB; only the company settings endpoint loads it.
    include: { role: true, org: { omit: { documentLogo: true }, include: { subscriptionPlan: true } } },
  })
}

const SESSION_USER_TTL_MS = 30_000
const sessionUserCache = new Map<string, { at: number; user: Promise<SessionUser> }>()

/**
 * The user + role + org + plan lookup every dashboard page and every
 * /api/v1 route starts with. Held in process memory for 30 s per user so a
 * page that fires several API calls pays this database round trip once
 * instead of once per call. Trade-off: a role/permission/suspension change
 * takes up to 30 s to apply.
 */
export function loadSessionUser(userId: string): Promise<SessionUser> {
  const hit = sessionUserCache.get(userId)
  if (hit && Date.now() - hit.at < SESSION_USER_TTL_MS) return hit.user
  const user = querySessionUser(userId)
  sessionUserCache.set(userId, { at: Date.now(), user })
  user.catch(() => sessionUserCache.delete(userId))
  if (sessionUserCache.size > 5000) sessionUserCache.clear()
  return user
}

export const getCurrentSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() })
})

/**
 * Non-throwing session resolver for app/dashboard/layout.tsx. Deliberately
 * returns a discriminated result instead of calling next/navigation's
 * redirect() for anything beyond the very top of the tree: a redirect()
 * thrown from inside this app's dashboard layout (even right after its
 * first await) has been empirically confirmed unreliable in this Next.js 16
 * + Turbopack dev setup — the throw executes, but the HTTP response still
 * comes back 200 with app/error.tsx's generic error UI instead of a real
 * redirect. The layout renders the appropriate screen directly (or a
 * client-side RedirectClient for the couple of cases that need to leave
 * /dashboard entirely) based on this result instead.
 */
export const resolveDashboardSession = cache(async () => {
  const session = await getCurrentSession()
  if (!session) return { kind: "unauthenticated" as const }

  const user = await loadSessionUser(session.user.id)
  if (!user) return { kind: "unauthenticated" as const }

  if (!user.orgId || !user.org) {
    return user.isSuperAdmin ? { kind: "superadmin-only" as const } : { kind: "unauthenticated" as const }
  }
  if (user.status !== "active") return { kind: "suspended" as const }
  if (user.carrierId) return { kind: "carrier" as const }

  const accessState = resolveOrgAccessState(user.org.status, user.org.opsAccessUntil)
  if (accessState === "pending") return { kind: "pending" as const, orgName: user.org.name }
  if (accessState === "restricted") {
    return {
      kind: "restricted" as const,
      orgName: user.org.name,
      message: restrictedMessage(user.org),
    }
  }

  const permissions = user.role
    ? (user.role.permissions.length > 0 ? user.role.permissions : SYSTEM_ROLE_PERMISSIONS[user.role.name] ?? [])
    : []

  return {
    kind: "ok" as const,
    session,
    user,
    orgId: user.orgId,
    org: user.org,
    role: user.role,
    permissions,
  }
})

/**
 * Throw-based convenience wrapper around resolveDashboardSession(), kept for
 * app/dashboard/page.tsx and app/profile/page.tsx, which destructure
 * {user, org, role} directly. In normal operation this is unreachable in its
 * non-"ok" branches — app/dashboard/layout.tsx already renders a fallback
 * screen instead of {children} for every other state, so a page component
 * only ever runs once the session is already known-good. The redirect()
 * calls here are a defensive fallback, not the primary gating mechanism.
 */
export const requireOrgSession = cache(async () => {
  const state = await resolveDashboardSession()
  if (state.kind === "ok") return state
  if (state.kind === "carrier") redirect("/carrier-portal")
  if (state.kind === "superadmin-only") redirect("/superadmin")
  if (state.kind === "pending") redirect("/auth/pending-approval")
  if (state.kind === "restricted") redirect("/auth/access-restricted")
  if (state.kind === "suspended") redirect("/auth/sign-in?error=account_suspended")
  redirect("/auth/sign-in")
})

/** Non-throwing resolver for app/carrier-portal/layout.tsx — same reasoning as resolveDashboardSession(). */
export const resolveCarrierSession = cache(async () => {
  const session = await getCurrentSession()
  if (!session) return { kind: "unauthenticated" as const }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { carrier: true, org: true },
  })
  if (!user || !user.orgId || !user.org) return { kind: "unauthenticated" as const }
  if (user.status !== "active") return { kind: "suspended" as const }
  if (!user.carrierId || !user.carrier) return { kind: "not-carrier" as const }

  return { kind: "ok" as const, session, user, orgId: user.orgId, carrierId: user.carrierId, carrier: user.carrier, org: user.org }
})

/** Non-throwing resolver for app/superadmin/layout.tsx — same reasoning as resolveDashboardSession(). */
export const resolveSuperAdminSession = cache(async () => {
  const session = await getCurrentSession()
  if (!session) return { kind: "unauthenticated" as const }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } })
  if (!user) return { kind: "unauthenticated" as const }
  if (!user.isSuperAdmin) return { kind: "not-superadmin" as const }
  if (user.status !== "active") return { kind: "suspended" as const }

  return { kind: "ok" as const, session, user }
})
