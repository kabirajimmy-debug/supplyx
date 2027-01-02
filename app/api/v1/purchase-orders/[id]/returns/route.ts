import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { invalidateTag } from "@/lib/cache"
import { createSupplierReturn } from "@/lib/returns"
import { supplierReturnSchema } from "@/lib/validations/returns"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const created = await createSupplierReturn(orgId, user.id, id, supplierReturnSchema.parse(await request.json()))
  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(created, { status: 201 })
})
