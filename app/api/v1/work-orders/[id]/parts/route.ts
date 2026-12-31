import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { consumeSparePart } from "@/lib/maintenance"
import { sparePartUsageSchema } from "@/lib/validations/maintenance"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: workOrderId } = await params
  const body = await request.json()
  const data = sparePartUsageSchema.parse(body)

  const usage = await consumeSparePart({
    orgId,
    userId: user.id,
    workOrderId,
    productId: data.productId,
    warehouseId: data.warehouseId,
    qty: data.qty,
  })

  return NextResponse.json(usage, { status: 201 })
})
