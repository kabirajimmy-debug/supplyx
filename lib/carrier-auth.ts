import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { getCurrentSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"

export class CarrierAuthError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/**
 * The carrier-portal equivalent of requireApiSession() — a completely
 * separate authorization boundary, not an extension of it. Every
 * /api/v1/carrier-portal/* route must call this, never requireApiSession(),
 * and every query inside must filter by the returned carrierId in addition
 * to orgId — tenantDb(orgId) alone only proves "this org's data," not "this
 * carrier's data."
 */
export async function requireCarrierSession() {
  const session = await getCurrentSession()
  if (!session) throw new CarrierAuthError("Not authenticated", 401)

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { carrier: true, org: true },
  })

  if (!user || !user.orgId || !user.org || !user.carrierId || !user.carrier) {
    throw new CarrierAuthError("Not a carrier account", 403)
  }
  if (user.status !== "active") throw new CarrierAuthError("Account suspended", 403)

  return { session, user, orgId: user.orgId, carrierId: user.carrierId, carrier: user.carrier, org: user.org }
}

/** Wraps a route handler so CarrierAuthError and unexpected errors become clean JSON responses. */
export function withCarrierApiErrors<T extends unknown[]>(handler: (...args: T) => Promise<Response>) {
  return async (...args: T): Promise<Response> => {
    try {
      return await handler(...args)
    } catch (error) {
      if (error instanceof CarrierAuthError) {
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
