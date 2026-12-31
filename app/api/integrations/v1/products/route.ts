import { z } from "zod"
import { integrationRoute } from "@/lib/integrations/auth"
import { listQuery, num, page, pageArgs, parseQuery } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const query = listQuery.extend({
  sku: z.string().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "DISCONTINUED"]).optional(),
})

/** The product catalogue. */
export const GET = integrationRoute("products:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const rows = await tenantDb(orgId).product.findMany({
    where: {
      ...(q.sku ? { sku: q.sku } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.updatedSince ? { updatedAt: { gte: q.updatedSince } } : {}),
    },
    orderBy: { id: "asc" },
    ...pageArgs(q),
    select: {
      id: true,
      sku: true,
      name: true,
      status: true,
      description: true,
      uom: true,
      barcode: true,
      hsCode: true,
      countryOfOrigin: true,
      weightKg: true,
      cost: true,
      sellingPrice: true,
      reorderPoint: true,
      safetyStock: true,
      category: { select: { id: true, name: true } },
      supplierId: true,
      createdAt: true,
      updatedAt: true,
    },
  })
  const result = page(rows, q.limit)
  return {
    ...result,
    data: result.data.map((p) => ({ ...p, weightKg: num(p.weightKg), cost: num(p.cost), sellingPrice: num(p.sellingPrice) })),
  }
})
