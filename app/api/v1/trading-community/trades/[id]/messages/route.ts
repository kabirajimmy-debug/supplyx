import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { requireTradeParticipant, listTradeMessages, postTradeMessage } from "@/lib/trades"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  await requireTradeParticipant(id, orgId)
  const messages = await listTradeMessages(id)
  return NextResponse.json({ messages })
})

const messageSchema = z.object({ body: z.string().min(1).max(4000) })

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { body } = messageSchema.parse(await request.json())

  await requireTradeParticipant(id, orgId)
  const message = await postTradeMessage({ tradeId: id, senderOrgId: orgId, senderUserId: user.id, body })
  return NextResponse.json(message, { status: 201 })
})
