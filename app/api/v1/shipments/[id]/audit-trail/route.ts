import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

/**
 * Read-only view of this shipment's own AuditLog trail (every logAudit()
 * call already made against it — create, updates, cargo lines, legs,
 * documents, port events). No separate audit table: AuditLog is the single
 * source of truth app-wide, this just filters it by entityId.
 */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id: shipmentId } = await params

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const entries = await db.auditLog.findMany({
    where: { entityType: "Shipment", entityId: shipmentId },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, email: true } } },
  })

  return NextResponse.json({ entries })
})
