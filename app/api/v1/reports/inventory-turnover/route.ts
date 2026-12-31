import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const WINDOW_DAYS = 90

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const windowStart = new Date(Date.now() - WINDOW_DAYS * 86_400_000)

  const [products, onHandRows, issuedRows, lastReceiptRows] = await Promise.all([
    db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, sku: true, name: true } }),
    db.inventoryTransaction.groupBy({ by: ["productId"], _sum: { qty: true } }),
    db.inventoryTransaction.groupBy({ by: ["productId"], where: { type: "ISSUE", createdAt: { gte: windowStart } }, _sum: { qty: true } }),
    db.inventoryTransaction.groupBy({ by: ["productId"], where: { type: "RECEIPT" }, _max: { createdAt: true } }),
  ])

  const onHandMap = new Map(onHandRows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
  const issuedMap = new Map(issuedRows.map((r) => [r.productId, Math.abs(Number(r._sum.qty ?? 0))]))
  const lastReceiptMap = new Map(lastReceiptRows.map((r) => [r.productId, r._max.createdAt]))

  const rows = products.map((p) => {
    const onHand = onHandMap.get(p.id) ?? 0
    const issued = issuedMap.get(p.id) ?? 0
    const turnoverRatio = onHand > 0 ? Math.round((issued / onHand) * 100) / 100 : null
    const lastReceipt = lastReceiptMap.get(p.id)
    const agingDays = lastReceipt ? Math.floor((Date.now() - lastReceipt.getTime()) / 86_400_000) : null
    return { sku: p.sku, name: p.name, onHand, issuedLast90Days: issued, turnoverRatio, agingDays }
  })

  return NextResponse.json({ windowDays: WINDOW_DAYS, rows })
})
