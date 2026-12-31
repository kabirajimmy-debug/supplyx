import { z } from "zod"
import { integrationRoute } from "@/lib/integrations/auth"
import { listQuery, page, pageArgs, parseQuery } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const query = listQuery.extend({
  status: z.enum(["OPERATIONAL", "DOWN", "MAINTENANCE", "SCHEDULED_MAINTENANCE", "RETIRED"]).optional(),
  assetNumber: z.string().optional(),
  serialNumber: z.string().optional(),
})

/** The equipment register. Look a machine up by `assetNumber` or `serialNumber` to get the id sensor readings attach to. */
export const GET = integrationRoute("equipment:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const rows = await tenantDb(orgId).equipment.findMany({
    where: {
      ...(q.status ? { status: q.status } : {}),
      ...(q.assetNumber ? { assetNumber: q.assetNumber } : {}),
      ...(q.serialNumber ? { serialNumber: q.serialNumber } : {}),
      ...(q.updatedSince ? { updatedAt: { gte: q.updatedSince } } : {}),
    },
    orderBy: { id: "asc" },
    ...pageArgs(q),
    select: {
      id: true,
      assetNumber: true,
      name: true,
      category: true,
      manufacturer: true,
      model: true,
      serialNumber: true,
      criticality: true,
      status: true,
      location: true,
      workCenter: { select: { id: true, name: true } },
      createdAt: true,
      updatedAt: true,
    },
  })
  return page(rows, q.limit)
})
