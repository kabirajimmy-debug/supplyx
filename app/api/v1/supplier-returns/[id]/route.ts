import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { cancelSupplierReturn, markSupplierReturnCredited, shipSupplierReturn } from "@/lib/returns"
import { supplierReturnActionSchema } from "@/lib/validations/returns"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const ret = await tenantDb(orgId).supplierReturn.findUnique({
    where: { id },
    include: {
      supplier: { select: { id: true, name: true } },
      po: { select: { id: true, poNumber: true, currency: true } },
      warehouse: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      lines: true,
    },
  })
  if (!ret) return NextResponse.json({ error: "Return not found" }, { status: 404 })
  return NextResponse.json(ret)
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = supplierReturnActionSchema.parse(await request.json())
  const result =
    body.action === "ship" ? await shipSupplierReturn(orgId, user.id, id, body)
    : body.action === "credited" ? await markSupplierReturnCredited(orgId, user.id, id, body.creditReference || "")
    : await cancelSupplierReturn(orgId, user.id, id)
  await invalidateTag(orgId, "purchase-orders")
  await invalidateTag(orgId, "products")
  return NextResponse.json(result)
})
