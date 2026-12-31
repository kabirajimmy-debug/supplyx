import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { notifyQuotationAwarded } from "@/lib/trading-community"

type Params = { params: Promise<{ id: string }> }

const awardSchema = z.object({ quotationId: z.string() })

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: rfqId } = await params
  const body = await request.json()
  const { quotationId } = awardSchema.parse(body)

  const db = tenantDb(orgId)
  const quotation = await db.quotation.findUnique({ where: { id: quotationId } })
  if (!quotation || quotation.rfqId !== rfqId) {
    return NextResponse.json({ error: "Quotation not found for this RFQ" }, { status: 404 })
  }

  await db.quotation.update({ where: { id: quotationId }, data: { status: "AWARDED" } })
  await db.quotation.updateMany({
    where: { rfqId, id: { not: quotationId } },
    data: { status: "REJECTED" },
  })
  const rfq = await db.rFQ.update({ where: { id: rfqId }, data: { status: "AWARDED" } })

  await logAudit({ orgId, userId: user.id, action: "award", entityType: "RFQ", entityId: rfqId, after: { awardedQuotationId: quotationId } })

  // No-op unless this quotation came from the community (respondingOrgId set).
  await notifyQuotationAwarded(quotationId)

  return NextResponse.json(rfq)
})
