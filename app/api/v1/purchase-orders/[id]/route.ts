import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { purchaseOrderSchema } from "@/lib/validations/purchase-order"
import { checkContractPrices, poHeaderData, poLinesData, resolvePoExchangeRate } from "@/lib/purchase-orders"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          country: true,
          address: true,
          taxId: true,
          website: true,
          contacts: { where: { isPrimary: true }, select: { name: true, email: true, phone: true }, take: 1 },
        },
      },
      lines: { include: { product: { select: { name: true, sku: true, hsCode: true, countryOfOrigin: true, batchTracked: true, inspectOnReceipt: true } } } },
      goodsReceipts: { include: { lines: true, receivedBy: { select: { name: true } } } },
      shippingNotices: { orderBy: { createdAt: "desc" } },
      invoices: { select: { id: true, invoiceNumber: true, amount: true, currency: true, status: true, type: true, dueDate: true } },
      deliveryWarehouse: { select: { id: true, name: true, address: true, city: true, country: true } },
      contract: { select: { id: true, title: true, contractNumber: true } },
    },
  })

  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })

  const approval = await db.approvalRequest.findFirst({
    where: { entityType: "PurchaseOrder", entityId: id },
    include: { decisions: true },
    orderBy: { createdAt: "desc" },
  })

  const contractChecks = await checkContractPrices(orgId, po)

  return NextResponse.json({ ...po, approval, contractChecks })
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const data = purchaseOrderSchema.parse(body)

  const db = tenantDb(orgId)
  const before = await db.purchaseOrder.findUnique({ where: { id }, include: { lines: true } })
  if (!before) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })
  if (!["DRAFT", "PENDING_APPROVAL", "APPROVED"].includes(before.status)) {
    return NextResponse.json({ error: "This PO can no longer be amended" }, { status: 400 })
  }

  const po = await db.purchaseOrder.update({
    where: { id },
    data: {
      ...poHeaderData(data),
      exchangeRate: await resolvePoExchangeRate(orgId, org.currency, data),
      // A PO that has already left draft is a formal amendment: bump its revision.
      ...(before.status !== "DRAFT" ? { revision: { increment: 1 } } : {}),
      lines: { deleteMany: {}, create: poLinesData(data.lines) },
    },
    include: { lines: true },
  })

  await logAudit({ orgId, userId: user.id, action: "amend", entityType: "PurchaseOrder", entityId: id, before, after: po })

  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(po)
})
