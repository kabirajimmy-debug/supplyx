import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const nonConformances = await db.nonConformance.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      supplier: { select: { name: true } },
      product: { select: { name: true, sku: true } },
      correctiveActions: { include: { assignedTo: { select: { name: true } } } },
    },
  })
  return NextResponse.json({ nonConformances })
})
