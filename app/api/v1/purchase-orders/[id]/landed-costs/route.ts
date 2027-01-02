import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { landedCostSchema } from "@/lib/validations/costing"
import { allocateLandedCost, baseCurrencyOf } from "@/lib/costing"

type Params = { params: Promise<{ id: string }> }

const FREIGHT_LABELS: Record<string, string> = { freight: "Freight", insurance: "Insurance", duty: "Import duty", tax: "Import taxes", handling: "Handling", other: "Other charges" }

/** Landed costs already allocated to the PO, plus shipment charges not yet allocated. */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({ where: { id }, select: { id: true, currency: true, shippingCost: true } })
  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })

  const [landedCosts, shipments] = await Promise.all([
    db.landedCost.findMany({ where: { poId: id }, orderBy: { createdAt: "desc" }, include: { createdBy: { select: { name: true } }, shipment: { select: { id: true, referenceNumber: true } } } }),
    db.shipment.findMany({ where: { poId: id }, select: { id: true, referenceNumber: true, freightCosts: { where: { landedCostId: null } } } }),
  ])
  const suggestions = shipments.flatMap((s) =>
    s.freightCosts.map((f) => ({
      freightCostId: f.id,
      shipmentId: s.id,
      shipmentRef: s.referenceNumber,
      description: `${FREIGHT_LABELS[f.type] ?? f.type} — shipment ${s.referenceNumber ?? ""}`.trim(),
      amount: Number(f.amount),
      currency: f.currency,
    }))
  )
  const shippingAllocated = landedCosts.some((l) => l.description === "PO shipping charge")
  if (po.shippingCost && Number(po.shippingCost) > 0 && !shippingAllocated) {
    suggestions.unshift({ freightCostId: "", shipmentId: "", shipmentRef: null, description: "PO shipping charge", amount: Number(po.shippingCost), currency: po.currency })
  }
  return NextResponse.json({ baseCurrency: await baseCurrencyOf(orgId), landedCosts, suggestions })
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = landedCostSchema.parse(await request.json())
  if (data.shipmentId) {
    const shipment = await tenantDb(orgId).shipment.findUnique({ where: { id: data.shipmentId }, select: { poId: true } })
    if (!shipment || shipment.poId !== id) return NextResponse.json({ error: "That shipment isn't linked to this PO" }, { status: 400 })
  }
  const landed = await allocateLandedCost({ orgId, userId: user.id, poId: id, ...data })
  await invalidateTag(orgId, "purchase-orders")
  await invalidateTag(orgId, "products")
  return NextResponse.json(landed, { status: 201 })
})
