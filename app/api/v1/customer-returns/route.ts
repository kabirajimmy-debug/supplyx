import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const returns = await tenantDb(orgId).customerReturn.findMany({
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { customer: { select: { name: true } }, salesOrder: { select: { id: true, orderNumber: true } }, lines: { select: { qty: true } } },
  })
  return NextResponse.json({ returns })
})
