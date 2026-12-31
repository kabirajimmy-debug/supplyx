import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { quotationSchema } from "@/lib/validations/procurement"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: rfqId } = await params
  const body = await request.json()
  const data = quotationSchema.parse(body)

  const db = tenantDb(orgId)
  const rfq = await db.rFQ.findUnique({ where: { id: rfqId } })
  if (!rfq) return NextResponse.json({ error: "RFQ not found" }, { status: 404 })

  const quotation = await db.quotation.create({
    data: {
      orgId,
      rfqId,
      supplierId: data.supplierId,
      currency: data.currency,
      validUntil: data.validUntil ? new Date(data.validUntil) : null,
      originInlandCost: data.originInlandCost,
      freightCost: data.freightCost,
      insuranceCost: data.insuranceCost,
      dutyCost: data.dutyCost,
      portChargesCost: data.portChargesCost,
      destinationInlandCost: data.destinationInlandCost,
      lines: {
        create: data.lines.map((line) => ({
          rfqLineId: line.rfqLineId,
          unitPrice: line.unitPrice,
          leadTimeDays: line.leadTimeDays,
          moq: line.moq,
        })),
      },
    },
    include: { lines: true },
  })

  await db.rFQSupplierInvite.updateMany({
    where: { rfqId, supplierId: data.supplierId },
    data: { status: "RESPONDED" },
  })

  if (rfq.status === "OPEN") {
    await db.rFQ.update({ where: { id: rfqId }, data: { status: "QUOTES_RECEIVED" } })
  }

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Quotation", entityId: quotation.id, after: quotation })

  return NextResponse.json(quotation, { status: 201 })
})
