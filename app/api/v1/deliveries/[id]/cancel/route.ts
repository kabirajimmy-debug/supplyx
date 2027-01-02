import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { cancelDelivery, DeliveryError } from "@/lib/deliveries"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  try {
    const note = await cancelDelivery(orgId, user.id, id)
    await logAudit({ orgId, userId: user.id, action: "cancel", entityType: "DeliveryNote", entityId: id, after: note })
    await invalidateTag(orgId, "inventory")
    return NextResponse.json(note)
  } catch (e) {
    if (e instanceof DeliveryError) return NextResponse.json({ error: e.message }, { status: 400 })
    throw e
  }
})
