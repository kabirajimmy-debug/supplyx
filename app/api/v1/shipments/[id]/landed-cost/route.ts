import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

/** Landed cost = Purchase Cost + Freight + Insurance + Duties + Taxes + Handling + Other. */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({
    where: { id },
    include: { po: { include: { lines: true } }, freightCosts: true },
  })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const purchaseCost = shipment.po ? shipment.po.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0) : 0

  const costsByType: Record<string, number> = { freight: 0, insurance: 0, duty: 0, tax: 0, handling: 0, other: 0 }
  for (const cost of shipment.freightCosts) {
    costsByType[cost.type] = (costsByType[cost.type] ?? 0) + Number(cost.amount)
  }

  const totalAdditionalCosts = Object.values(costsByType).reduce((sum, v) => sum + v, 0)

  return NextResponse.json({
    purchaseCost,
    ...costsByType,
    totalAdditionalCosts,
    landedCost: purchaseCost + totalAdditionalCosts,
  })
})
