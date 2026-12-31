import { NextResponse } from "next/server"
import { z } from "zod"
import { IntegrationApiError, integrationRoute } from "@/lib/integrations/auth"
import { listQuery, optionalIsoDate, page, pageArgs, parseQuery } from "@/lib/integrations/query"
import { tenantDb } from "@/lib/tenant-db"

const MAX_READINGS_PER_REQUEST = 500

const reading = z.object({
  /** Your identifier for the device, e.g. a serial number or MAC address. */
  deviceId: z.string().trim().min(1).max(100),
  /** What was measured, e.g. "temperature", "humidity", "vibration", "fuel_level", "door_open". */
  metric: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Use letters, numbers, dot, dash or underscore"),
  value: z.number().finite(),
  unit: z.string().trim().max(20).optional(),
  equipmentId: z.string().optional(),
  shipmentId: z.string().optional(),
  warehouseId: z.string().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  /** When the device took the measurement; defaults to the time it is received. */
  recordedAt: optionalIsoDate,
})

const body = z.object({ readings: z.array(reading).min(1).max(MAX_READINGS_PER_REQUEST) })

/**
 * Send sensor readings, one or up to 500 per request. The whole batch is
 * accepted or rejected together: an unknown equipment, shipment or warehouse
 * id fails the request with the offending ids listed.
 */
export const POST = integrationRoute("telemetry:write", async ({ orgId, apiKeyId, request }) => {
  const input = body.parse(await request.json())
  const db = tenantDb(orgId)

  const ids = (key: "equipmentId" | "shipmentId" | "warehouseId") => [...new Set(input.readings.map((r) => r[key]).filter((v): v is string => !!v))]
  const [equipmentIds, shipmentIds, warehouseIds] = [ids("equipmentId"), ids("shipmentId"), ids("warehouseId")]
  const [equipment, shipments, warehouses] = await Promise.all([
    equipmentIds.length ? db.equipment.findMany({ where: { id: { in: equipmentIds } }, select: { id: true } }) : [],
    shipmentIds.length ? db.shipment.findMany({ where: { id: { in: shipmentIds } }, select: { id: true } }) : [],
    warehouseIds.length ? db.warehouse.findMany({ where: { id: { in: warehouseIds } }, select: { id: true } }) : [],
  ])
  const missing = (wanted: string[], found: { id: string }[]) => wanted.filter((id) => !found.some((f) => f.id === id))
  const unknown = { equipmentId: missing(equipmentIds, equipment), shipmentId: missing(shipmentIds, shipments), warehouseId: missing(warehouseIds, warehouses) }
  const problems = Object.entries(unknown).filter(([, list]) => list.length > 0)
  if (problems.length > 0) {
    throw new IntegrationApiError(422, "unknown_reference", `No reading was stored. Unknown ${problems.map(([field, list]) => `${field}: ${list.join(", ")}`).join("; ")}`)
  }

  const receivedAt = new Date()
  const result = await db.sensorReading.createMany({
    data: input.readings.map((r) => ({
      orgId,
      deviceId: r.deviceId,
      metric: r.metric,
      value: r.value,
      unit: r.unit ?? null,
      equipmentId: r.equipmentId ?? null,
      shipmentId: r.shipmentId ?? null,
      warehouseId: r.warehouseId ?? null,
      lat: r.lat ?? null,
      lng: r.lng ?? null,
      recordedAt: r.recordedAt ?? receivedAt,
      receivedAt,
      apiKeyId,
    })),
  })
  return NextResponse.json({ accepted: result.count, receivedAt: receivedAt.toISOString() }, { status: 201 })
})

const query = listQuery.omit({ updatedSince: true }).extend({
  deviceId: z.string().optional(),
  metric: z.string().optional(),
  equipmentId: z.string().optional(),
  shipmentId: z.string().optional(),
  warehouseId: z.string().optional(),
  from: optionalIsoDate,
  to: optionalIsoDate,
})

/** Read stored sensor readings, newest first. */
export const GET = integrationRoute("telemetry:read", async ({ orgId, request }) => {
  const q = parseQuery(request, query)
  const rows = await tenantDb(orgId).sensorReading.findMany({
    where: {
      ...(q.deviceId ? { deviceId: q.deviceId } : {}),
      ...(q.metric ? { metric: q.metric } : {}),
      ...(q.equipmentId ? { equipmentId: q.equipmentId } : {}),
      ...(q.shipmentId ? { shipmentId: q.shipmentId } : {}),
      ...(q.warehouseId ? { warehouseId: q.warehouseId } : {}),
      ...(q.from || q.to ? { recordedAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
    },
    orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
    ...pageArgs(q),
    select: { id: true, deviceId: true, metric: true, value: true, unit: true, equipmentId: true, shipmentId: true, warehouseId: true, lat: true, lng: true, recordedAt: true, receivedAt: true },
  })
  return page(rows, q.limit)
})
