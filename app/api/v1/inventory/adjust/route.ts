import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { inventoryAdjustmentSchema } from "@/lib/validations/warehouse"
import { postInventoryTransaction } from "@/lib/inventory"

/** Manual adjustments, damaged-stock write-offs, and customer/production returns. */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = inventoryAdjustmentSchema.parse(body)

  const transaction = await postInventoryTransaction({
    orgId,
    userId: user.id,
    productId: data.productId,
    warehouseId: data.warehouseId,
    type: data.type,
    qty: data.qty,
    notes: data.notes,
  })

  return NextResponse.json(transaction, { status: 201 })
})
