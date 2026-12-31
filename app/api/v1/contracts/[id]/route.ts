import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { contractSchema } from "@/lib/validations/procurement"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const contract = await tenantDb(orgId).contract.findUnique({
    where: { id },
    include: { supplier: { select: { id: true, name: true, country: true } } },
  })
  if (!contract) return NextResponse.json({ error: "Contract not found" }, { status: 404 })
  return NextResponse.json(contract)
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const data = contractSchema.parse(body)

  const db = tenantDb(orgId)
  const before = await db.contract.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Contract not found" }, { status: 404 })

  const contract = await db.contract.update({
    where: { id },
    data: {
      supplierId: data.supplierId,
      title: data.title,
      type: data.type,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      value: data.value,
      currency: data.currency,
      terms: data.terms,
    },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Contract", entityId: id, before, after: contract })

  return NextResponse.json(contract)
})
