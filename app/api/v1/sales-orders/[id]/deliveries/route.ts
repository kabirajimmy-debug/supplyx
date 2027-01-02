import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { deliverySchema } from "@/lib/validations/delivery"
import { createDelivery, DeliveryError } from "@/lib/deliveries"

type Params = { params: Promise<{ id: string }> }

/** Dispatch goods against the order: issues stock and updates delivered quantities. */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = deliverySchema.parse(await request.json())
  try {
    const note = await createDelivery(orgId, user.id, id, data)
    await logAudit({ orgId, userId: user.id, action: "create", entityType: "DeliveryNote", entityId: note.id, after: note })
    await invalidateTag(orgId, "inventory")
    return NextResponse.json(note, { status: 201 })
  } catch (e) {
    if (e instanceof DeliveryError) return NextResponse.json({ error: e.message }, { status: 400 })
    throw e
  }
})
