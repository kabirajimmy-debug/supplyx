import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const workOrders = await db.maintenanceWorkOrder.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      equipment: { select: { name: true, assetNumber: true } },
      technician: { select: { name: true } },
      partsUsed: { include: { product: { select: { cost: true } } } },
      laborEntries: true,
    },
  })

  const rows = workOrders.map((wo) => {
    const partsCost = wo.partsUsed.reduce((sum, p) => sum + Number(p.qtyUsed) * Number(p.product.cost ?? 0), 0)
    const laborCost = wo.laborEntries.reduce((sum, e) => sum + Number(e.laborCost ?? 0), 0)
    const vendorCost = Number(wo.vendorCost ?? 0)
    const otherCost = Number(wo.otherCost ?? 0)
    return {
      workOrderNumber: wo.workOrderNumber ?? wo.id.slice(-6),
      equipment: wo.equipment.assetNumber ?? wo.equipment.name,
      type: wo.type,
      status: wo.status,
      technician: wo.technician?.name ?? null,
      partsCost,
      laborCost,
      vendorCost,
      otherCost,
      totalCost: partsCost + laborCost + vendorCost + otherCost,
      createdAt: wo.createdAt.toISOString().slice(0, 10),
    }
  })

  return NextResponse.json({ rows })
})
