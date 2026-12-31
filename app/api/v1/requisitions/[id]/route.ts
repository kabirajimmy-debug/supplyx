import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const requisition = await db.requisition.findUnique({
    where: { id },
    include: {
      requestedBy: { select: { name: true, email: true } },
      lines: { include: { product: { select: { name: true, sku: true } } } },
      rfqs: { select: { id: true, title: true, status: true } },
    },
  })

  if (!requisition) return NextResponse.json({ error: "Requisition not found" }, { status: 404 })

  const approval = await db.approvalRequest.findFirst({
    where: { entityType: "Requisition", entityId: id },
    include: { decisions: true },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ ...requisition, approval })
})
