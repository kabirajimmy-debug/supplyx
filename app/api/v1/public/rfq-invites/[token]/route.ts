import { NextRequest, NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { getPublicRfqInvite } from "@/lib/rfqs"

type Params = { params: Promise<{ token: string }> }

/** No requireApiSession() — the invite's own publicToken is the authentication. */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { token } = await params
  const invite = await getPublicRfqInvite(token)
  if (!invite) return NextResponse.json({ error: "Invite not found" }, { status: 404 })
  return NextResponse.json(invite)
})
