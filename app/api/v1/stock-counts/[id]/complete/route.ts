import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { postInventoryTransaction } from "@/lib/inventory"
import { stockCountCompleteSchema } from "@/lib/validations/warehouse"

type Params = { params: Promise<{ id: string }> }

/** Posts the variance between counted and system qty as CYCLE_COUNT adjustment transactions. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const { lines } = stockCountCompleteSchema.parse(body)

  const db = tenantDb(orgId)
  const stockCount = await db.stockCount.findUnique({ where: { id }, include: { lines: true } })
  if (!stockCount) return NextResponse.json({ error: "Stock count not found" }, { status: 404 })
  if (stockCount.status === "COMPLETED") {
    return NextResponse.json({ error: "This stock count is already completed" }, { status: 400 })
  }

  // Each counted line touches a distinct product — independent, so run them
  // together instead of paying a DB round trip per line, serially.
  await Promise.all(
    lines.map(async (line) => {
      const existingLine = stockCount.lines.find((l) => l.productId === line.productId)
      if (!existingLine) return

      await db.stockCountLine.update({ where: { id: existingLine.id }, data: { countedQty: line.countedQty } })

      const variance = line.countedQty - Number(existingLine.systemQty)
      if (variance !== 0) {
        await postInventoryTransaction({
          orgId,
          userId: user.id,
          productId: line.productId,
          warehouseId: stockCount.warehouseId,
          type: "CYCLE_COUNT",
          qty: variance,
          referenceType: "StockCount",
          referenceId: id,
          notes: `Cycle count variance: system ${existingLine.systemQty}, counted ${line.countedQty}`,
        })
      }
    })
  )

  const updated = await db.stockCount.update({ where: { id }, data: { status: "COMPLETED" } })

  await logAudit({ orgId, userId: user.id, action: "complete", entityType: "StockCount", entityId: id, after: updated })

  return NextResponse.json(updated)
})
