import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { inviteCarrierUserSchema } from "@/lib/validations/logistics"
import { inviteCarrierUser } from "@/lib/carrier-invite"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: carrierId } = await params
  const data = inviteCarrierUserSchema.parse(await request.json())

  try {
    const { user: invited, inviteUrl, emailSent } = await inviteCarrierUser(orgId, user.id, carrierId, data.email, data.name)
    return NextResponse.json({ invitedUserId: invited.id, inviteUrl, emailSent }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't invite this user"
    return NextResponse.json({ error: message }, { status: 400 })
  }
})
