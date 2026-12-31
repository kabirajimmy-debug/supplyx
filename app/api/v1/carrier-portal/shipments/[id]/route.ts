import { NextRequest, NextResponse } from "next/server"
import { requireCarrierSession, withCarrierApiErrors } from "@/lib/carrier-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const GET = withCarrierApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, carrierId } = await requireCarrierSession()
  const { id } = await params

  const shipment = await tenantDb(orgId).shipment.findUnique({
    where: { id },
    include: {
      po: { select: { poNumber: true, supplier: { select: { name: true } } } },
      containers: true,
      milestones: { orderBy: { createdAt: "asc" } },
      documents: true,
      checkpoints: { orderBy: { recordedAt: "desc" } },
      proofOfDelivery: true,
    },
  })

  // Not found AND wrong-carrier both return the same 404 — never leak that
  // a shipment exists but belongs to a different carrier.
  if (!shipment || shipment.carrierId !== carrierId) {
    return NextResponse.json({ error: "Shipment not found" }, { status: 404 })
  }

  return NextResponse.json(shipment)
})
