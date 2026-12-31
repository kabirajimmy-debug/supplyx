import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { shipmentUpdateSchema } from "@/lib/validations/logistics"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const shipment = await tenantDb(orgId).shipment.findUnique({
    where: { id },
    include: {
      org: { select: { name: true, address: true, country: true, phone: true, email: true, taxId: true } },
      po: {
        include: {
          supplier: { include: { contacts: true } },
          quotation: true,
          lines: { include: { product: { select: { hsCode: true, countryOfOrigin: true, uom: true, weightKg: true } } } },
          invoices: { include: { lines: true }, orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
      carrier: { select: { id: true, name: true, contactEmail: true, contactPhone: true } },
      freightForwarder: { select: { id: true, name: true, contactEmail: true, contactPhone: true } },
      containers: true,
      cargoLines: { include: { product: { select: { name: true, sku: true } } }, orderBy: { createdAt: "asc" } },
      legs: { include: { carrier: { select: { id: true, name: true } } }, orderBy: { legNumber: "asc" } },
      milestones: { include: { recordedBy: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
      documents: true,
      freightCosts: true,
      checkpoints: { orderBy: { recordedAt: "desc" } },
      proofOfDelivery: true,
      portOperationEvents: { include: { recordedBy: { select: { name: true } } }, orderBy: { recordedAt: "desc" } },
      tradePermits: true,
    },
  })

  if (!shipment) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })
  return NextResponse.json(shipment)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = shipmentUpdateSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const existing = await db.shipment.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: "Shipment not found" }, { status: 404 })

  if (data.carrierId) {
    const carrier = await db.carrier.findUnique({ where: { id: data.carrierId } })
    if (!carrier) return NextResponse.json({ error: "Carrier not found" }, { status: 404 })
  }
  if (data.freightForwarderId) {
    const forwarder = await db.carrier.findUnique({ where: { id: data.freightForwarderId } })
    if (!forwarder) return NextResponse.json({ error: "Freight forwarder not found" }, { status: 404 })
  }

  const shipment = await db.shipment.update({
    where: { id },
    data: {
      ...(data.carrierId !== undefined && { carrierId: data.carrierId }),
      ...(data.freightForwarderId !== undefined && { freightForwarderId: data.freightForwarderId }),
      ...(data.shipmentType !== undefined && { shipmentType: data.shipmentType }),
      ...(data.priority !== undefined && { priority: data.priority }),
      ...(data.customerName !== undefined && { customerName: data.customerName }),
      ...(data.bookingReference !== undefined && { bookingReference: data.bookingReference }),
      ...(data.incoterm !== undefined && { incoterm: data.incoterm }),
      ...(data.incotermLocation !== undefined && { incotermLocation: data.incotermLocation }),
      ...(data.customsDeclarationNumber !== undefined && { customsDeclarationNumber: data.customsDeclarationNumber }),
      ...(data.customsRegime !== undefined && { customsRegime: data.customsRegime }),
      ...(data.customsStatus !== undefined && { customsStatus: data.customsStatus }),
      ...(data.customsOffice !== undefined && { customsOffice: data.customsOffice }),
      ...(data.customsProcedureCode !== undefined && { customsProcedureCode: data.customsProcedureCode }),
      ...(data.customsReleaseNumber !== undefined && { customsReleaseNumber: data.customsReleaseNumber }),
      ...(data.customsBroker !== undefined && { customsBroker: data.customsBroker }),
      ...(data.customsClearanceDate !== undefined && {
        customsClearanceDate: data.customsClearanceDate ? new Date(data.customsClearanceDate) : null,
      }),
      ...(data.masterBlNumber !== undefined && { masterBlNumber: data.masterBlNumber }),
      ...(data.houseBlNumber !== undefined && { houseBlNumber: data.houseBlNumber }),
      ...(data.exchangeRate !== undefined && { exchangeRate: data.exchangeRate }),
      ...(data.dutiesAmount !== undefined && { dutiesAmount: data.dutiesAmount }),
      ...(data.taxesAmount !== undefined && { taxesAmount: data.taxesAmount }),
    },
    include: { carrier: { select: { id: true, name: true } }, freightForwarder: { select: { id: true, name: true } } },
  })

  await logAudit({
    orgId,
    userId: user.id,
    action: "update",
    entityType: "Shipment",
    entityId: id,
    before: existing,
    after: shipment,
  })

  return NextResponse.json(shipment)
})
