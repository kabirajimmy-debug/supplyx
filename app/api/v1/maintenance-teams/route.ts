import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { maintenanceTeamSchema } from "@/lib/validations/technicians"
import { createMaintenanceTeam } from "@/lib/technicians"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const teams = await db.maintenanceTeam.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      leader: { select: { name: true } },
      members: { include: { technician: { include: { user: { select: { name: true } } } } } },
    },
  })
  return NextResponse.json({ teams })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = maintenanceTeamSchema.parse(await request.json())
  const team = await createMaintenanceTeam(orgId, user.id, data)
  return NextResponse.json(team, { status: 201 })
})
