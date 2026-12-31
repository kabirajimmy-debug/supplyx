import { integrationRoute, notFound } from "@/lib/integrations/auth"
import { SHIPMENT_SELECT } from "@/lib/integrations/shipments"
import { tenantDb } from "@/lib/tenant-db"

/** One shipment with its milestones and its 100 most recent GPS checkpoints. */
export const GET = integrationRoute<{ id: string }>("shipments:read", async ({ orgId, params }) => {
  const shipment = await tenantDb(orgId).shipment.findFirst({
    where: { id: params.id },
    select: {
      ...SHIPMENT_SELECT,
      milestones: { orderBy: { createdAt: "asc" }, select: { id: true, status: true, location: true, note: true, createdAt: true } },
      checkpoints: { orderBy: { recordedAt: "desc" }, take: 100, select: { id: true, lat: true, lng: true, note: true, source: true, recordedAt: true } },
    },
  })
  if (!shipment) throw notFound("Shipment")
  return { data: shipment }
})
