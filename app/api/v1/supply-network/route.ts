import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { getCachedOrFetch } from "@/lib/cache"
import { buildSupplyNetwork } from "@/lib/supply-network"

/** Map data: nodes by tier, sub-tier links, trade lanes, risks and data coverage. */
export const GET = withApiErrors(async () => {
  const { orgId, org } = await requireApiSession()
  const network = await getCachedOrFetch(orgId, "supply-network:v1", () => buildSupplyNetwork(orgId), { ttlSeconds: 120, tags: ["supply-network"] })
  return NextResponse.json({ ...network, baseCurrency: org.currency })
})
