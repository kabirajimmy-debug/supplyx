import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const shipments = await db.shipment.findMany({
    include: { freightCosts: true, po: { select: { poNumber: true, lines: true } } },
    orderBy: { createdAt: "desc" },
  })

  const rows = shipments.map((s) => {
    const purchaseCost = s.po ? s.po.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0) : 0
    const freightTotal = s.freightCosts.reduce((sum, c) => sum + Number(c.amount), 0)
    return {
      shipmentId: s.id,
      poNumber: s.po?.poNumber ?? null,
      mode: s.mode,
      route: `${s.originPort} -> ${s.destPort}`,
      status: s.status,
      purchaseCost,
      freightTotal,
      landedCost: purchaseCost + freightTotal,
    }
  })

  return NextResponse.json({ rows })
})
