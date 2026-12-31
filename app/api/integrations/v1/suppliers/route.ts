import { z } from "zod"
import { integrationRoute } from "@/lib/integrations/auth"
import { listQuery, page, pageArgs, parseQuery } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const query = listQuery.extend({
  country: z.string().optional(),
  status: z.enum(["APPLICATION", "VERIFICATION", "DOCUMENT_REVIEW", "APPROVAL", "ACTIVE", "REJECTED", "SUSPENDED"]).optional(),
})

/** Suppliers. Bank details and internal notes are never exposed through this API. */
export const GET = integrationRoute("suppliers:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const rows = await tenantDb(orgId).supplier.findMany({
    where: {
      ...(q.country ? { country: q.country } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.updatedSince ? { updatedAt: { gte: q.updatedSince } } : {}),
    },
    orderBy: { id: "asc" },
    ...pageArgs(q),
    select: {
      id: true,
      name: true,
      country: true,
      address: true,
      website: true,
      status: true,
      latitude: true,
      longitude: true,
      locationPrecision: true,
      leadTimeDays: true,
      moq: true,
      incoterms: true,
      currency: true,
      riskScore: true,
      qualityScore: true,
      deliveryScore: true,
      createdAt: true,
      updatedAt: true,
    },
  })
  return page(rows, q.limit)
})
