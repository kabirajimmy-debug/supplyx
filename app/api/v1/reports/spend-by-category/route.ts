import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const COMMITTED_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"]

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const pos = await db.purchaseOrder.findMany({
    where: { status: { in: COMMITTED_STATUSES as never[] } },
    include: { lines: { include: { product: { select: { category: { select: { name: true } } } } } } },
  })

  const byCategory = new Map<string, number>()
  for (const po of pos) {
    for (const line of po.lines) {
      const category = line.product?.category?.name ?? "Uncategorized"
      byCategory.set(category, (byCategory.get(category) ?? 0) + Number(line.qty) * Number(line.unitPrice))
    }
  }

  const rows = [...byCategory.entries()].map(([category, spend]) => ({ category, spend })).sort((a, b) => b.spend - a.spend)
  return NextResponse.json({ rows })
})
