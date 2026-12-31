import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { purchaseOrderSchema } from "@/lib/validations/purchase-order"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  const db = tenantDb(orgId)
  const po = await db.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: { select: { id: true, name: true, country: true } },
      lines: { include: { product: { select: { name: true, sku: true } } } },
      goodsReceipts: { include: { lines: true, receivedBy: { select: { name: true } } } },
      invoices: true,
    },
  })

  if (!po) return NextResponse.json({ error: "Purchase order not found" }, { status: 404 })

  const approval = await db.approvalRequest.findFirst({
    where: { entityType: "PurchaseOrder", entityId: id },
    include: { decisions: true },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ ...po, approval })
})

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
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
      supplierId: data.supplierId,
      incoterms: data.incoterms,
      currency: data.currency,
      isBlanket: data.isBlanket,
      lines: {
        deleteMany: {},
        create: data.lines.map((line) => ({
          productId: line.productId || null,
          description: line.description,
          qty: line.qty,
          unitPrice: line.unitPrice,
        })),
      },
    },
    include: { lines: true },
  })

  await logAudit({ orgId, userId: user.id, action: "amend", entityType: "PurchaseOrder", entityId: id, before, after: po })

  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(po)
})
