import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { searchUsitcHtsCodes } from "@/lib/hs-code-lookup"

// Proxies the live USITC HTS search (see lib/hs-code-lookup.ts) — the
// browser never calls the third-party government API directly, so this app
// controls caching/rate-limiting/auth and the search stays behind the same
// session check as every other /api/v1/* route.
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const q = searchParams.get("q")?.trim() ?? ""

  if (q.length < 2) return NextResponse.json({ results: [] })

  const results = await searchUsitcHtsCodes(orgId, q)
  return NextResponse.json({ results })
})
