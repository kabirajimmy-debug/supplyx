import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { listTradesForOrg } from "@/lib/trades"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const trades = await listTradesForOrg(orgId)
  return NextResponse.json({ trades })
})
