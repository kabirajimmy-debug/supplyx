import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const suppliers = await db.supplier.findMany({
    include: {
      purchaseOrders: { select: { id: true, status: true, lines: true } },
      _count: { select: { purchaseOrders: true } },
    },
  })

  const rows = suppliers.map((s) => {
    const committedPOs = s.purchaseOrders.filter((po) => ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"].includes(po.status))
    const totalSpend = committedPOs.reduce((sum, po) => sum + po.lines.reduce((s2, l) => s2 + Number(l.qty) * Number(l.unitPrice), 0), 0)
    return {
      name: s.name,
      country: s.country,
      status: s.status,
      qualityScore: s.qualityScore,
      deliveryScore: s.deliveryScore,
      riskScore: s.riskScore,
      poCount: s._count.purchaseOrders,
      totalSpend,
    }
  })

  rows.sort((a, b) => b.totalSpend - a.totalSpend)
  return NextResponse.json({ rows })
})
