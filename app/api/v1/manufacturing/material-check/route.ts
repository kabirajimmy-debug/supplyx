import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { checkMaterialAvailability } from "@/lib/manufacturing"

/**
 * Live BOM-explosion preview used by the "new production order" form —
 * distinct from /api/v1/production-orders/[id]/availability, which checks
 * an order that already exists. Same underlying checkMaterialAvailability().
 */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const bomId = searchParams.get("bomId")
  const warehouseId = searchParams.get("warehouseId")
  const qty = Number(searchParams.get("qty"))

  if (!bomId || !warehouseId || !qty || qty <= 0) {
    return NextResponse.json({ error: "bomId, warehouseId, and a positive qty are required" }, { status: 400 })
  }

  const result = await checkMaterialAvailability(orgId, bomId, qty, warehouseId)
  return NextResponse.json(result)
})
