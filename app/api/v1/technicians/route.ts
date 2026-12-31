import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { technicianProfileSchema } from "@/lib/validations/technicians"
import { upsertTechnicianProfile, getTechnicianWorkload } from "@/lib/technicians"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const profiles = await db.technicianProfile.findMany({
    orderBy: { createdAt: "asc" },
    include: { user: { select: { id: true, name: true, email: true, status: true } } },
  })

  const withWorkload = await Promise.all(
    profiles.map(async (p) => ({ ...p, workload: await getTechnicianWorkload(orgId, p.userId) }))
  )

  return NextResponse.json({ technicians: withWorkload })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = technicianProfileSchema.parse(await request.json())
  const profile = await upsertTechnicianProfile(orgId, user.id, data)
  return NextResponse.json(profile, { status: 201 })
})
