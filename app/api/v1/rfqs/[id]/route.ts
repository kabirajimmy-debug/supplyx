import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const rfq = await db.rFQ.findUnique({
    where: { id },
    include: {
      lines: { include: { product: { select: { name: true, sku: true } } } },
      invites: { include: { supplier: { select: { id: true, name: true, country: true } } } },
      quotations: {
        include: {
          supplier: { select: { id: true, name: true, qualityScore: true, deliveryScore: true, riskScore: true } },
          lines: true,
          purchaseOrders: { select: { id: true, poNumber: true } },
        },
      },
    },
  })

  if (!rfq) return NextResponse.json({ error: "RFQ not found" }, { status: 404 })
  return NextResponse.json(rfq)
})

const visibilitySchema = z.object({ visibility: z.enum(["PRIVATE", "COMMUNITY", "SELECTED_PARTNERS"]) })

// Narrow, dedicated endpoint for the one field the Trading Community layer
// needs to toggle after creation — not a general RFQ-edit route.
export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const { visibility } = visibilitySchema.parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.rFQ.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "RFQ not found" }, { status: 404 })

  const rfq = await db.rFQ.update({ where: { id }, data: { visibility } })
  await logAudit({ orgId, userId: user.id, action: "update_visibility", entityType: "RFQ", entityId: id, before, after: rfq })

  return NextResponse.json(rfq)
})
