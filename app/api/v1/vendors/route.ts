import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { maintenanceVendorSchema } from "@/lib/validations/vendors"
import { createMaintenanceVendor } from "@/lib/vendors"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const vendors = await db.maintenanceVendor.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { workOrders: true } } },
  })
  return NextResponse.json({ vendors })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = maintenanceVendorSchema.parse(await request.json())
  const vendor = await createMaintenanceVendor(orgId, user.id, data)
  return NextResponse.json(vendor, { status: 201 })
})
