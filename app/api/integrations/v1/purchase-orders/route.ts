import { z } from "zod"
import { integrationRoute } from "@/lib/integrations/auth"
import { listQuery, num, page, pageArgs, parseQuery } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED", "CANCELLED"] as const
const query = listQuery.extend({ status: z.enum(STATUSES).optional(), supplierId: z.string().optional(), poNumber: z.string().optional() })

/** Purchase orders with their lines and received quantities. */
export const GET = integrationRoute("purchase-orders:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const rows = await tenantDb(orgId).purchaseOrder.findMany({
    where: {
      ...(q.status ? { status: q.status } : {}),
      ...(q.supplierId ? { supplierId: q.supplierId } : {}),
      ...(q.poNumber ? { poNumber: q.poNumber } : {}),
      ...(q.updatedSince ? { updatedAt: { gte: q.updatedSince } } : {}),
    },
    orderBy: { id: "asc" },
    ...pageArgs(q),
    select: {
      id: true,
      poNumber: true,
      status: true,
      currency: true,
      incoterms: true,
      isBlanket: true,
      supplier: { select: { id: true, name: true, country: true } },
      lines: { select: { id: true, productId: true, description: true, qty: true, unitPrice: true, receivedQty: true, product: { select: { sku: true } } } },
      createdAt: true,
      updatedAt: true,
    },
  })
  const result = page(rows, q.limit)
  return {
    ...result,
    data: result.data.map((po) => {
      const lines = po.lines.map((l) => ({
        id: l.id,
        productId: l.productId,
        sku: l.product?.sku ?? null,
        description: l.description,
        quantity: num(l.qty) ?? 0,
        unitPrice: num(l.unitPrice) ?? 0,
        quantityReceived: num(l.receivedQty) ?? 0,
      }))
      return { ...po, lines, total: Math.round(lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0) * 100) / 100 }
    }),
  }
})
