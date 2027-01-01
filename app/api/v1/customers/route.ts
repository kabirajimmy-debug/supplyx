import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { customerSchema } from "@/lib/validations/sales"
import { customerData } from "@/lib/sales"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const customers = await tenantDb(orgId).customer.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { salesOrders: true, salesInvoices: true } } },
  })
  return NextResponse.json({ customers })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = customerSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const clash = await db.customer.findFirst({ where: { name: data.name.trim() }, select: { id: true } })
  if (clash) return NextResponse.json({ error: `A customer named ${data.name} already exists` }, { status: 409 })
  const customer = await db.customer.create({ data: { orgId, ...(await customerData(data)) } })
  await invalidateTag(orgId, "supply-network")
  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Customer", entityId: customer.id, after: customer })
  return NextResponse.json(customer, { status: 201 })
})
