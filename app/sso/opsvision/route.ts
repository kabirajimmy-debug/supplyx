import { headers } from "next/headers"
import { NextResponse, type NextRequest } from "next/server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { fetchOpsClaims, linkOpsCompany } from "@/lib/opsvision"
import { isOpsAccessOpen, OPSVISION_PROVIDER } from "@/lib/opsvision-config"

export const dynamic = "force-dynamic"

/**
 * Where "Continue with OPSVision" lands after Better Auth has signed the person in: reads their
 * company and its apps from OPSVision, sets up the organization here and opens the dashboard.
 */
export async function GET(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url))
  const h = await headers()
  const session = await auth.api.getSession({ headers: h })
  if (!session) return to("/auth/sign-in")

  const account = await prisma.account.findFirst({
    where: { userId: session.user.id, providerId: OPSVISION_PROVIDER },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  })
  if (!account) return to("/auth/opsvision?reason=account")

  const token = await auth.api
    .getAccessToken({ body: { accountId: account.id, userId: session.user.id }, headers: h })
    .then((r) => r?.accessToken ?? null)
    .catch((err) => {
      console.error("[opsvision] access token failed", err instanceof Error ? err.message : err)
      return null
    })
  const claims = await fetchOpsClaims(token).catch(() => null)
  if (!claims) return to("/auth/opsvision?reason=unreachable")
  if (!isOpsAccessOpen(claims)) return to(`/auth/opsvision?reason=${claims.tenant ? "plan" : "company"}`)

  const linked = await linkOpsCompany(session.user.id, claims)
  if (!linked.ok) return to("/auth/opsvision?reason=other-company")
  return to("/dashboard")
}
