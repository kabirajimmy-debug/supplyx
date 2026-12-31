import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { rfqSchema } from "@/lib/validations/procurement"
import { createRfq, RfqError } from "@/lib/rfqs"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const rfqs = await db.rFQ.findMany({
    orderBy: { createdAt: "desc" },
    include: { invites: { include: { supplier: { select: { name: true } } } }, _count: { select: { quotations: true } } },
  })
  return NextResponse.json({ rfqs })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = rfqSchema.parse(await request.json())

  try {
    const rfq = await createRfq(orgId, user.id, data)
    return NextResponse.json(rfq, { status: 201 })
  } catch (error) {
    if (error instanceof RfqError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
})
