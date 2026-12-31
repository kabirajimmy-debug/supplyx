import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { requisitionSchema } from "@/lib/validations/procurement"
import { createRequisition } from "@/lib/requisitions"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status") ?? undefined

  const db = tenantDb(orgId)
  const requisitions = await db.requisition.findMany({
    where: status ? { status: status as never } : {},
    orderBy: { createdAt: "desc" },
    include: { requestedBy: { select: { name: true } }, lines: true },
  })

  return NextResponse.json({ requisitions })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = requisitionSchema.parse(body)

  const requisition = await createRequisition(orgId, user.id, data)
  return NextResponse.json(requisition, { status: 201 })
})
