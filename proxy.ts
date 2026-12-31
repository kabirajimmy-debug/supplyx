import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getSessionCookie } from "better-auth/cookies"

/**
 * Fast, optimistic gate: redirects to /login when there's no session cookie
 * at all. This only checks cookie *presence*, not validity — the real
 * session + org-membership + role check happens server-side in
 * app/dashboard/layout.tsx via auth.api.getSession(), per Next.js's own
 * guidance that Proxy alone must never be the sole authorization boundary.
 *
 * Next.js 16 deprecated `middleware.ts` in favor of this `proxy.ts`
 * file/export convention (function renamed `middleware` -> `proxy`).
 */
export function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request)

  if (!sessionCookie) {
    const loginUrl = new URL("/auth/sign-in", request.url)
    loginUrl.searchParams.set("redirect", request.nextUrl.pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Module-entitlement redirects must happen in app/dashboard/layout.tsx
  // itself (before its Suspense-wrapped children render) — a redirect()
  // thrown from a route segment below app/dashboard/loading.tsx's implicit
  // Suspense boundary gets silently absorbed by Turbopack dev's streaming
  // instead of producing a real HTTP redirect. usePathname() isn't
  // available in a Server Component layout, so the pathname is forwarded
  // here as a request header instead.
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-pathname", request.nextUrl.pathname)
  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: ["/dashboard/:path*", "/supplier-portal/:path*", "/carrier-portal/:path*", "/profile/:path*", "/superadmin/:path*"],
}
