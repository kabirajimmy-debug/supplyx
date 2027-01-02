import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const returns = await tenantDb(orgId).supplierReturn.findMany({
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { supplier: { select: { name: true } }, po: { select: { id: true, poNumber: true } }, lines: { select: { qty: true, unitCost: true } } },
  })
  return NextResponse.json({ returns })
})
