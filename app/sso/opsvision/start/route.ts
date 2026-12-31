import { headers } from "next/headers"
import { NextResponse, type NextRequest } from "next/server"

import { auth } from "@/lib/auth"
import { OPSVISION_PROVIDER, opsvisionConfigured } from "@/lib/opsvision-config"

export const dynamic = "force-dynamic"

/**
 * One-click entry from ops-vision.com ("Open SupplyX") and the "Continue with OPSVision" button.
 * Someone already signed in on OPSVision comes straight back signed in here.
 */
export async function GET(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url))
  if (!opsvisionConfigured) return to("/auth/sign-in")

  const { headers: setHeaders, response } = await auth.api.signInSocial({
    body: { provider: OPSVISION_PROVIDER, callbackURL: "/sso/opsvision", errorCallbackURL: "/auth/opsvision?reason=account" },
    headers: await headers(),
    returnHeaders: true,
  })
  if (!response?.url) return to("/auth/sign-in")

  const res = NextResponse.redirect(response.url)
  // Keeps the state/PKCE cookies Better Auth set for the callback.
  for (const cookie of setHeaders.getSetCookie()) res.headers.append("set-cookie", cookie)
  return res
}
