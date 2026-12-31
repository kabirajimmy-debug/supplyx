import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { budgetSchema } from "@/lib/validations/finance"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const period = searchParams.get("period") ?? new Date().toISOString().slice(0, 7)

  const db = tenantDb(orgId)
  const budgets = await db.budget.findMany({ where: { period }, include: { category: { select: { name: true } } } })

  const purchaseOrders = await db.purchaseOrder.findMany({
    where: {
      status: { in: ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"] },
      createdAt: { gte: new Date(`${period}-01`), lt: new Date(new Date(`${period}-01`).setMonth(new Date(`${period}-01`).getMonth() + 1)) },
    },
    include: { lines: { include: { product: { select: { categoryId: true } } } } },
  })

  const actualByCategory = new Map<string, number>()
  for (const po of purchaseOrders) {
    for (const line of po.lines) {
      const categoryId = line.product?.categoryId
      if (!categoryId) continue
      const amount = Number(line.qty) * Number(line.unitPrice)
      actualByCategory.set(categoryId, (actualByCategory.get(categoryId) ?? 0) + amount)
    }
  }

  const rows = budgets.map((b) => ({
    categoryId: b.categoryId,
    categoryName: b.category.name,
    period: b.period,
    budgeted: Number(b.amount),
    actual: actualByCategory.get(b.categoryId) ?? 0,
  }))

  return NextResponse.json({ period, rows })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = budgetSchema.parse(body)

  const db = tenantDb(orgId)
  const before = await db.budget.findUnique({
    where: { orgId_categoryId_period: { orgId, categoryId: data.categoryId, period: data.period } },
  })
  const budget = await db.budget.upsert({
    where: { orgId_categoryId_period: { orgId, categoryId: data.categoryId, period: data.period } },
    update: { amount: data.amount },
    create: { orgId, categoryId: data.categoryId, period: data.period, amount: data.amount },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: before ? "update" : "create",
    entityType: "Budget",
    entityId: budget.id,
    before: before ?? undefined,
    after: budget,
  })

  return NextResponse.json(budget, { status: 201 })
})
