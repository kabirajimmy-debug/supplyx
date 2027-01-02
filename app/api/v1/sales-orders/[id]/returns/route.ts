import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { invalidateTag } from "@/lib/cache"
import { createCustomerReturn } from "@/lib/returns"
import { customerReturnSchema } from "@/lib/validations/returns"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const created = await createCustomerReturn(orgId, user.id, id, customerReturnSchema.parse(await request.json()))
  await invalidateTag(orgId, "sales-orders")
  return NextResponse.json(created, { status: 201 })
})
