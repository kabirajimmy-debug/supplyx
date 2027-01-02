import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { cancelCustomerReturn, creditCustomerReturn, receiveCustomerReturn } from "@/lib/returns"
import { customerReturnActionSchema } from "@/lib/validations/returns"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const ret = await db.customerReturn.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true } },
      salesOrder: { select: { id: true, orderNumber: true } },
      warehouse: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      lines: true,
    },
  })
  if (!ret) return NextResponse.json({ error: "Return not found" }, { status: 404 })
  const creditNote = ret.creditNoteId ? await db.salesInvoice.findUnique({ where: { id: ret.creditNoteId }, select: { id: true, invoiceNumber: true, status: true, total: true, currency: true } }) : null
  return NextResponse.json({ ...ret, creditNote })
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const { action } = customerReturnActionSchema.parse(await request.json())
  const result =
    action === "receive" ? await receiveCustomerReturn(orgId, user.id, id)
    : action === "credit" ? await creditCustomerReturn(orgId, user, org, id)
    : await cancelCustomerReturn(orgId, user.id, id)
  await invalidateTag(orgId, "sales-orders")
  await invalidateTag(orgId, "products")
  return NextResponse.json(result)
})
