import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const COMMITTED_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"]

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const purchaseOrders = await db.purchaseOrder.findMany({
    where: { status: { in: COMMITTED_STATUSES as never[] } },
    include: {
      supplier: { select: { id: true, name: true } },
      lines: { include: { product: { select: { category: { select: { name: true } } } } } },
    },
  })

  const bySupplier = new Map<string, { supplierId: string; supplierName: string; total: number }>()
  const byMonth = new Map<string, number>()
  const byCategory = new Map<string, number>()
  let total = 0

  for (const po of purchaseOrders) {
    const poTotal = po.lines.reduce((sum, line) => sum + Number(line.qty) * Number(line.unitPrice), 0)
    total += poTotal

    const supplierEntry = bySupplier.get(po.supplierId) ?? { supplierId: po.supplierId, supplierName: po.supplier.name, total: 0 }
    supplierEntry.total += poTotal
    bySupplier.set(po.supplierId, supplierEntry)

    const monthKey = po.createdAt.toISOString().slice(0, 7)
    byMonth.set(monthKey, (byMonth.get(monthKey) ?? 0) + poTotal)

    for (const line of po.lines) {
      const lineTotal = Number(line.qty) * Number(line.unitPrice)
      const categoryName = line.product?.category?.name ?? "Uncategorized"
      byCategory.set(categoryName, (byCategory.get(categoryName) ?? 0) + lineTotal)
    }
  }

  return NextResponse.json({
    total,
    bySupplier: [...bySupplier.values()].sort((a, b) => b.total - a.total),
    byMonth: [...byMonth.entries()].map(([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month)),
    byCategory: [...byCategory.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  })
})
