import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { tradePermitSchema } from "@/lib/validations/logistics"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const permits = await tenantDb(orgId).tradePermit.findMany({
    orderBy: { createdAt: "desc" },
    include: { product: { select: { id: true, name: true, sku: true } }, shipment: { select: { id: true, referenceNumber: true } } },
  })
  return NextResponse.json({ permits })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = tradePermitSchema.parse(await request.json())

  const db = tenantDb(orgId)
  if (data.productId) {
    const product = await db.product.findUnique({ where: { id: data.productId } })
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 })
  }
  if (data.shipmentId) {
    const shipment = await db.shipment.findUnique({ where: { id: data.shipmentId } })
    if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })
  }

  const permit = await db.tradePermit.create({
    data: {
      orgId,
      type: data.type,
      permitNumber: data.permitNumber || null,
      issuingAuthority: data.issuingAuthority || null,
      issueDate: data.issueDate ? new Date(data.issueDate) : null,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      fileUrl: data.fileUrl || null,
      fileName: data.fileName || null,
      notes: data.notes || null,
      productId: data.productId || null,
      shipmentId: data.shipmentId || null,
    },
    include: { product: { select: { id: true, name: true, sku: true } }, shipment: { select: { id: true, referenceNumber: true } } },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "TradePermit", entityId: permit.id, after: permit })
  return NextResponse.json(permit, { status: 201 })
})
