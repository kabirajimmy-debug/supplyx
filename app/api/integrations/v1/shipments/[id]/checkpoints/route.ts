import { NextResponse } from "next/server"
import { z } from "zod"
import { integrationRoute, notFound } from "@/lib/integrations/auth"
import { optionalIsoDate } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const body = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  note: z.string().trim().max(300).optional(),
  /** When the position was taken; defaults to now. */
  recordedAt: optionalIsoDate,
})

/**
 * Record where a shipment is. Meant for GPS trackers and carrier systems:
 * the newest checkpoint becomes the shipment's live position on the
 * logistics movements map.
 */
export const POST = integrationRoute<{ id: string }>("shipments:write", async ({ orgId, apiKeyName, request, params }) => {
  const input = body.parse(await request.json())
  const db = tenantDb(orgId)
  const shipment = await db.shipment.findFirst({ where: { id: params.id }, select: { id: true } })
  if (!shipment) throw notFound("Shipment")

  const checkpoint = await db.shipmentCheckpoint.create({
    data: {
      shipmentId: shipment.id,
      lat: input.lat,
      lng: input.lng,
      note: input.note ?? null,
      source: `api:${apiKeyName}`,
      ...(input.recordedAt ? { recordedAt: input.recordedAt } : {}),
    },
    select: { id: true, lat: true, lng: true, note: true, source: true, recordedAt: true },
  })
  return NextResponse.json({ data: checkpoint }, { status: 201 })
})
