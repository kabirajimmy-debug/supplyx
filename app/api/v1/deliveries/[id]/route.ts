import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const note = await tenantDb(orgId).deliveryNote.findUnique({
    where: { id },
    include: {
      customer: true,
      salesOrder: { select: { id: true, orderNumber: true, customerReference: true } },
      warehouse: { select: { id: true, name: true, address: true, city: true, country: true } },
      lines: { include: { product: { select: { sku: true } } } },
      createdBy: { select: { name: true } },
      shipments: { select: { id: true, referenceNumber: true, status: true, mode: true } },
    },
  })
  if (!note) return NextResponse.json({ error: "Delivery note not found" }, { status: 404 })
  return NextResponse.json(note)
})
