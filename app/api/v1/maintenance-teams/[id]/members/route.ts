import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { addTeamMemberSchema } from "@/lib/validations/technicians"
import { addTeamMember } from "@/lib/technicians"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { technicianId } = addTeamMemberSchema.parse(await request.json())

  try {
    const member = await addTeamMember(orgId, user.id, id, technicianId)
    return NextResponse.json(member, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't add member"
    return NextResponse.json({ error: message }, { status: message === "Team not found" ? 404 : 400 })
  }
})
