import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { listRespondedQuotations } from "@/lib/trading-community"

// A responding org's own submitted community quotations — filtered strictly
// to respondingOrgId = the caller's own org (see listRespondedQuotations()).
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const quotations = await listRespondedQuotations(orgId)
  return NextResponse.json({ quotations })
})
