import { z } from "zod"
import { integrationRoute } from "@/lib/integrations/auth"
import { listQuery, page, pageArgs, parseQuery } from "@/lib/integrations/query"
import { SHIPMENT_SELECT, SHIPMENT_STATUSES } from "@/lib/integrations/shipments"
import { tenantDb } from "@/lib/tenant-db"

const query = listQuery.extend({
  status: z.enum(SHIPMENT_STATUSES).optional(),
  referenceNumber: z.string().optional(),
  trackingRef: z.string().optional(),
})

/** Shipments. Find one by `referenceNumber` or `trackingRef` to get the id a tracker should post checkpoints to. */
export const GET = integrationRoute("shipments:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const rows = await tenantDb(orgId).shipment.findMany({
    where: {
      ...(q.status ? { status: q.status } : {}),
      ...(q.referenceNumber ? { referenceNumber: q.referenceNumber } : {}),
      ...(q.trackingRef ? { trackingRef: q.trackingRef } : {}),
      ...(q.updatedSince ? { updatedAt: { gte: q.updatedSince } } : {}),
    },
    orderBy: { id: "asc" },
    ...pageArgs(q),
    select: SHIPMENT_SELECT,
  })
  return page(rows, q.limit)
})
