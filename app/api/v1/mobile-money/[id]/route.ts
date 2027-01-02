import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { confirmMobileMoneyRequest } from "@/lib/mobile-money"

type Params = { params: Promise<{ id: string }> }

/** Check the status with the provider now (records the payment once it succeeds). */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  return NextResponse.json(await confirmMobileMoneyRequest(orgId, id))
})
