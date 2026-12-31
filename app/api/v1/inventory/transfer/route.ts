import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { inventoryTransferSchema } from "@/lib/validations/warehouse"
import { postInventoryTransaction } from "@/lib/inventory"

/** Warehouse-to-warehouse transfer: an OUT transaction at the source and an IN transaction at the destination, linked by transferRef. */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = inventoryTransferSchema.parse(body)

  if (data.fromWarehouseId === data.toWarehouseId) {
    return NextResponse.json({ error: "Source and destination warehouses must differ" }, { status: 400 })
  }

  const transferRef = randomUUID()

  const [outTx, inTx] = await Promise.all([
    postInventoryTransaction({
      orgId,
      userId: user.id,
      productId: data.productId,
      warehouseId: data.fromWarehouseId,
      type: "TRANSFER",
      qty: -data.qty,
      transferRef,
      notes: data.notes,
    }),
    postInventoryTransaction({
      orgId,
      userId: user.id,
      productId: data.productId,
      warehouseId: data.toWarehouseId,
      type: "TRANSFER",
      qty: data.qty,
      transferRef,
      notes: data.notes,
    }),
  ])

  return NextResponse.json({ out: outTx, in: inTx }, { status: 201 })
})
