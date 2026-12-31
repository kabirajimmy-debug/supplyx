import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { supplierTransitionSchema, SUPPLIER_STATUS_ORDER } from "@/lib/validations/supplier"

type Params = { params: Promise<{ id: string }> }

const FORWARD_ONLY_FROM: ReadonlySet<string> = new Set(SUPPLIER_STATUS_ORDER)

/**
 * Supplier onboarding workflow: Application -> Verification -> Document
 * Review -> Approval -> Active, with Rejected/Suspended reachable from any
 * state. Every transition is audit-logged (before/after status + note).
 */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const { status: nextStatus, note } = supplierTransitionSchema.parse(body)

  const db = tenantDb(orgId)
  const supplier = await db.supplier.findUnique({ where: { id } })
  if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })

  const statusOrder: readonly string[] = SUPPLIER_STATUS_ORDER

  if (FORWARD_ONLY_FROM.has(supplier.status) && FORWARD_ONLY_FROM.has(nextStatus)) {
    const currentIndex = statusOrder.indexOf(supplier.status)
    const nextIndex = statusOrder.indexOf(nextStatus)
    if (nextIndex !== currentIndex + 1) {
      return NextResponse.json(
        { error: `Cannot move from ${supplier.status} to ${nextStatus} — onboarding stages must advance one at a time.` },
        { status: 400 }
      )
    }
  }

  const updated = await db.supplier.update({ where: { id }, data: { status: nextStatus } })

  await logAudit({
    orgId,
    userId: user.id,
    action: "status_transition",
    entityType: "Supplier",
    entityId: id,
    before: { status: supplier.status },
    after: { status: updated.status, note: note ?? null },
  })

  await invalidateTag(orgId, "suppliers")

  return NextResponse.json(updated)
})
