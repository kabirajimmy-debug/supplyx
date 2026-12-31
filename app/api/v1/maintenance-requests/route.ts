import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { maintenanceRequestSchema } from "@/lib/validations/maintenance-requests"
import { createMaintenanceRequest } from "@/lib/maintenance-requests"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const requests = await db.maintenanceRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      equipment: { select: { name: true, assetNumber: true } },
      requester: { select: { name: true } },
      reviewedBy: { select: { name: true } },
    },
  })
  return NextResponse.json({ requests })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = maintenanceRequestSchema.parse(await request.json())
  const created = await createMaintenanceRequest(orgId, user.id, data)
  return NextResponse.json(created, { status: 201 })
})
