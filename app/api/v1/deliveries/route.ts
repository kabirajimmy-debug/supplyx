import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const status = request.nextUrl.searchParams.get("status")
  const deliveries = await tenantDb(orgId).deliveryNote.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      customer: { select: { id: true, name: true } },
      salesOrder: { select: { id: true, orderNumber: true } },
      warehouse: { select: { id: true, name: true } },
      _count: { select: { lines: true } },
    },
  })
  return NextResponse.json({ deliveries })
})
