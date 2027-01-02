import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { proofOfDeliverySchema } from "@/lib/validations/delivery"

type Params = { params: Promise<{ id: string }> }

/** Record proof of delivery: who received the goods, when, and an optional signed copy. */
export const PUT = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = proofOfDeliverySchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.deliveryNote.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Delivery note not found" }, { status: 404 })
  if (before.status === "CANCELLED") return NextResponse.json({ error: "This delivery was cancelled" }, { status: 400 })
  const receivedAt = data.receivedAt ? new Date(data.receivedAt) : new Date()
  if (Number.isNaN(receivedAt.getTime())) return NextResponse.json({ error: "Invalid date" }, { status: 400 })
  const note = await db.deliveryNote.update({
    where: { id },
    data: {
      status: "DELIVERED",
      podReceivedBy: data.receivedBy,
      podReceivedAt: receivedAt,
      podNotes: data.notes || null,
      ...(data.fileUrl ? { podFileUrl: data.fileUrl, podFileName: data.fileName || "proof-of-delivery" } : {}),
    },
  })
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "DeliveryNote", entityId: id, before, after: note })
  return NextResponse.json(note)
})
