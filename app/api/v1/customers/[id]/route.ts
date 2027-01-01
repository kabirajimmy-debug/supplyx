import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { customerSchema } from "@/lib/validations/sales"
import { customerData, customerOutstandingBase } from "@/lib/sales"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, org } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      salesOrders: { orderBy: { orderDate: "desc" }, take: 50, select: { id: true, orderNumber: true, status: true, orderDate: true, currency: true } },
      salesInvoices: {
        orderBy: { issueDate: "desc" },
        take: 50,
        select: { id: true, invoiceNumber: true, type: true, status: true, issueDate: true, dueDate: true, total: true, amountPaid: true, currency: true },
      },
    },
  })
  if (!customer) return NextResponse.json({ error: "Customer not found" }, { status: 404 })
  const outstandingBase = await customerOutstandingBase(orgId, id)
  return NextResponse.json({ ...customer, outstandingBase, baseCurrency: org.currency })
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = customerSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.customer.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Customer not found" }, { status: 404 })
  const clash = await db.customer.findFirst({ where: { name: data.name.trim(), id: { not: id } }, select: { id: true } })
  if (clash) return NextResponse.json({ error: `A customer named ${data.name} already exists` }, { status: 409 })
  const customer = await db.customer.update({ where: { id }, data: await customerData(data) })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Customer", entityId: id, before, after: customer })
  return NextResponse.json(customer)
})
