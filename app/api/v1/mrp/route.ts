import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { calculateMrp } from "@/lib/manufacturing"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const requirements = await calculateMrp(orgId)
  return NextResponse.json({ requirements })
})
