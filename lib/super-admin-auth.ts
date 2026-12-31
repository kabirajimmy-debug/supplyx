import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { getCurrentSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"

export class SuperAdminAuthError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/**
 * The platform-operator equivalent of requireApiSession() — a completely
 * separate authorization boundary, not an extension of it. Every
 * /api/v1/superadmin/* route must call this, never requireApiSession(). Super
 * Admin routes deliberately query the unscoped `prisma` client directly, not
 * tenantDb() — the whole point of this portal is cross-tenant visibility.
 */
export async function requireSuperAdminSession() {
  const session = await getCurrentSession()
  if (!session) throw new SuperAdminAuthError("Not authenticated", 401)

  const user = await prisma.user.findUnique({ where: { id: session.user.id } })
  if (!user || !user.isSuperAdmin) throw new SuperAdminAuthError("Not authorized", 403)
  if (user.status !== "active") throw new SuperAdminAuthError("Account suspended", 403)

  return { session, user }
}

/** Wraps a route handler so SuperAdminAuthError and unexpected errors become clean JSON responses. */
export function withSuperAdminApiErrors<T extends unknown[]>(handler: (...args: T) => Promise<Response>) {
  return async (...args: T): Promise<Response> => {
    try {
      return await handler(...args)
    } catch (error) {
      if (error instanceof SuperAdminAuthError) {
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
