import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { contractSchema } from "@/lib/validations/procurement"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const contracts = await db.contract.findMany({
    orderBy: { endDate: "asc" },
    include: { supplier: { select: { name: true } } },
  })
  return NextResponse.json({ contracts })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()
  const data = contractSchema.parse(body)

  const db = tenantDb(orgId)
  const contract = await db.contract.create({
    data: {
      orgId,
      supplierId: data.supplierId,
      title: data.title,
      type: data.type,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      value: data.value,
      currency: data.currency,
      terms: data.terms,
      status: "ACTIVE",
    },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Contract", entityId: contract.id, after: contract })

  return NextResponse.json(contract, { status: 201 })
})
