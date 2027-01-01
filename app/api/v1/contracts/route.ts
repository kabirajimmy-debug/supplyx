import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { contractSchema } from "@/lib/validations/procurement"
import { contractData, contractItemsData, contractNumberTaken, nextContractNumber } from "@/lib/contracts"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const contracts = await db.contract.findMany({
    orderBy: { endDate: "asc" },
    include: { supplier: { select: { name: true } }, _count: { select: { items: true, purchaseOrders: true } } },
  })
  return NextResponse.json({ contracts })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = contractSchema.parse(await request.json())

  const contractNumber = data.contractNumber?.trim() || (await nextContractNumber(orgId))
  const taken = await contractNumberTaken(orgId, contractNumber)
  if (taken) return NextResponse.json({ error: taken }, { status: 409 })

  const db = tenantDb(orgId)
  const contract = await db.contract.create({
    data: {
      orgId,
      ...contractData(data),
      contractNumber,
      status: data.status ?? "ACTIVE",
      items: { create: contractItemsData(data.items) },
    },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Contract", entityId: contract.id, after: contract })

  return NextResponse.json(contract, { status: 201 })
})
