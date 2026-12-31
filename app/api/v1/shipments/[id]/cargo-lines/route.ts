import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { shipmentCargoLineSchema } from "@/lib/validations/logistics"
import { enrichProductFromLine } from "@/lib/products"

type Params = { params: Promise<{ id: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id: shipmentId } = await params
  const data = shipmentCargoLineSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  const cargoLine = await db.shipmentCargoLine.create({
    data: {
      shipmentId,
      productId: data.productId || null,
      poLineId: data.poLineId || null,
      description: data.description,
      qty: data.qty,
      unit: data.unit,
      grossWeightKg: data.grossWeightKg,
      netWeightKg: data.netWeightKg,
      volumeCbm: data.volumeCbm,
      hsCode: data.hsCode || null,
      hsDescription: data.hsDescription || null,
      dutyRatePercent: data.dutyRatePercent,
      vatRatePercent: data.vatRatePercent,
      exciseRatePercent: data.exciseRatePercent,
      requiredPermits: data.requiredPermits || null,
      importRestrictions: data.importRestrictions || null,
      countryOfOrigin: data.countryOfOrigin || null,
      packageType: data.packageType || null,
      numberOfPackages: data.numberOfPackages,
      dangerousGoods: data.dangerousGoods,
    },
    include: { product: { select: { name: true, sku: true } } },
  })

  await logAudit({ orgId, userId: user.id, action: "add_cargo_line", entityType: "Shipment", entityId: shipmentId, after: cargoLine })

  if (data.productId) {
    await enrichProductFromLine(orgId, data.productId, {
      hsCode: data.hsCode,
      countryOfOrigin: data.countryOfOrigin,
      weightKg: data.netWeightKg,
      uom: data.unit,
    })
  }

  return NextResponse.json(cargoLine, { status: 201 })
})
