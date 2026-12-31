import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { requireTradeParticipant } from "@/lib/trades"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const { trade, counterpartRole } = await requireTradeParticipant(id, orgId)
  return NextResponse.json({ ...trade, myRole: counterpartRole })
})
