import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const workOrder = await tenantDb(orgId).maintenanceWorkOrder.findUnique({
    where: { id },
    include: {
      equipment: { select: { id: true, name: true, assetNumber: true, location: true, status: true } },
      technician: { select: { id: true, name: true, email: true } },
      partsUsed: { include: { product: { select: { name: true, sku: true, cost: true } } }, orderBy: { createdAt: "asc" } },
      tasks: { orderBy: { order: "asc" } },
      laborEntries: { include: { technician: { select: { name: true } } }, orderBy: { startTime: "asc" } },
      vendor: { select: { id: true, name: true } },
    },
  })

  if (!workOrder) return NextResponse.json({ error: "Work order not found" }, { status: 404 })
  return NextResponse.json(workOrder)
})
