import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { requireTradeParticipant, listTradeEvents } from "@/lib/trades"

export const GET = withApiErrors(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  await requireTradeParticipant(id, orgId)
  const events = await listTradeEvents(id)
  return NextResponse.json({ events })
})
