import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const job = await tenantDb(orgId).transportJob.findUnique({
    where: { id },
    include: {
      bookedCarrier: { select: { id: true, name: true } },
      shipment: { select: { referenceNumber: true } },
      quotes: { include: { carrier: { select: { id: true, name: true, rating: true } } }, orderBy: { price: "asc" } },
      publicQuotes: { orderBy: { price: "asc" } },
      documents: { orderBy: { createdAt: "desc" } },
    },
  })

  if (!job) return NextResponse.json({ error: "Transport job not found" }, { status: 404 })
  return NextResponse.json(job)
})
