import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { contractSchema } from "@/lib/validations/procurement"
import { contractData, contractItemsData, contractNumberTaken } from "@/lib/contracts"
import { documentTotals } from "@/lib/commerce"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params
  const contract = await tenantDb(orgId).contract.findUnique({
    where: { id },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          country: true,
          address: true,
          taxId: true,
          contacts: { where: { isPrimary: true }, select: { name: true, email: true, phone: true }, take: 1 },
        },
      },
      items: { include: { product: { select: { sku: true, name: true } } } },
      purchaseOrders: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          poNumber: true,
          status: true,
          currency: true,
          createdAt: true,
          shippingCost: true,
          lines: { select: { qty: true, unitPrice: true, discountPercent: true, taxRatePercent: true } },
        },
      },
    },
  })
  if (!contract) return NextResponse.json({ error: "Contract not found" }, { status: 404 })

  // Committed spend under this contract (approved or later POs), excluding tax.
  const committed = contract.purchaseOrders
    .filter((po) => !["DRAFT", "PENDING_APPROVAL", "CANCELLED"].includes(po.status))
    .reduce((sum, po) => sum + documentTotals(po.lines).net, 0)

  return NextResponse.json({ ...contract, committedSpend: committed })
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = contractSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const before = await db.contract.findUnique({ where: { id }, include: { items: true } })
  if (!before) return NextResponse.json({ error: "Contract not found" }, { status: 404 })

  const contractNumber = data.contractNumber?.trim() || before.contractNumber
  if (contractNumber) {
    const taken = await contractNumberTaken(orgId, contractNumber, id)
    if (taken) return NextResponse.json({ error: taken }, { status: 409 })
  }

  const contract = await db.contract.update({
    where: { id },
    data: {
      ...contractData(data),
      contractNumber,
      ...(data.status && before.status === "DRAFT" ? { status: data.status } : {}),
      // Changing a contract that is already in force is an amendment.
      ...(before.status !== "DRAFT" ? { version: { increment: 1 } } : {}),
      ...(data.items ? { items: { deleteMany: {}, create: contractItemsData(data.items) } } : {}),
    },
  })

  await logAudit({ orgId, userId: user.id, action: "update", entityType: "Contract", entityId: id, before, after: contract })

  return NextResponse.json(contract)
})
