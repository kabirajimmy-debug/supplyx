import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { getCachedOrFetch, invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { purchaseOrderSchema, fromQuotationSchema } from "@/lib/validations/purchase-order"
import { emitUsageEvent } from "@/lib/billing"
import { syncTradeForPurchaseOrder } from "@/lib/trading-community"
import { poHeaderData, poLinesData, resolvePoExchangeRate } from "@/lib/purchase-orders"
import { getRate } from "@/lib/exchange-rates"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status") ?? undefined

  const purchaseOrders = await getCachedOrFetch(
    orgId,
    `purchase-orders:list:${status ?? "all"}`,
    () =>
      tenantDb(orgId).purchaseOrder.findMany({
        where: status ? { status: status as never } : {},
        orderBy: { createdAt: "desc" },
        include: { supplier: { select: { name: true } }, lines: true },
      }),
    { ttlSeconds: 60, tags: ["purchase-orders"] }
  )
  return NextResponse.json({ purchaseOrders })
})

async function nextPoNumber(orgId: string) {
  const db = tenantDb(orgId)
  const count = await db.purchaseOrder.count()
  return `PO-${String(count + 1).padStart(5, "0")}`
}

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  const body = await request.json()
  const db = tenantDb(orgId)

  // Two entry points: generate directly from an awarded quotation, or a manual PO.
  if (body.quotationId && !body.lines) {
    const { quotationId } = fromQuotationSchema.parse(body)
    const quotation = await db.quotation.findUnique({
      where: { id: quotationId },
      include: { lines: { include: { rfqLine: { include: { product: true } } } } },
    })
    if (!quotation) return NextResponse.json({ error: "Quotation not found" }, { status: 404 })

    // Idempotent: a quotation can back at most one PO (enforced at the DB
    // level too via @@unique([quotationId])) — re-generating just returns
    // the one that already exists instead of creating a duplicate.
    const existingPo = await db.purchaseOrder.findFirst({ where: { quotationId }, include: { lines: true } })
    if (existingPo) return NextResponse.json(existingPo)

    const poNumber = await nextPoNumber(orgId)
    // Carry the supplier's agreed commercial terms onto the new PO.
    const supplier = await db.supplier.findUnique({
      where: { id: quotation.supplierId },
      select: { incoterms: true, paymentTerms: true },
    })
    const po = await db.purchaseOrder.create({
      data: {
        orgId,
        poNumber,
        supplierId: quotation.supplierId,
        quotationId: quotation.id,
        currency: quotation.currency,
        status: "DRAFT",
        orderDate: new Date(),
        incoterms: supplier?.incoterms ?? null,
        paymentTerms: supplier?.paymentTerms ?? org.defaultPaymentTerms ?? null,
        buyerContactName: user.name,
        buyerContactEmail: user.email,
        exchangeRate: await getRate(orgId, quotation.currency, org.currency),
        lines: {
          create: quotation.lines.map((line) => ({
            productId: line.rfqLine.productId,
            description: line.rfqLine.description,
            qty: line.rfqLine.qty,
            unitPrice: line.unitPrice,
          })),
        },
      },
      include: { lines: true },
    })

    await logAudit({ orgId, userId: user.id, action: "create", entityType: "PurchaseOrder", entityId: po.id, after: po })
    await emitUsageEvent(orgId, "po_created", po.id)
    await invalidateTag(orgId, "purchase-orders")
    // No-op unless this quotation came from a community RFQ (respondingOrgId
    // set) — the private, non-community PO flow is otherwise unaffected.
    await syncTradeForPurchaseOrder(po.id)
    return NextResponse.json(po, { status: 201 })
  }

  const data = purchaseOrderSchema.parse(body)
  const poNumber = await nextPoNumber(orgId)
  const po = await db.purchaseOrder.create({
    data: {
      orgId,
      poNumber,
      ...poHeaderData(data),
      orderDate: poHeaderData(data).orderDate ?? new Date(),
      quotationId: data.quotationId || null,
      exchangeRate: await resolvePoExchangeRate(orgId, org.currency, data),
      status: "DRAFT",
      lines: { create: poLinesData(data.lines) },
    },
    include: { lines: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "PurchaseOrder", entityId: po.id, after: po })
  await emitUsageEvent(orgId, "po_created", po.id)
  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(po, { status: 201 })
})
