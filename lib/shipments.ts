import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { getCarrierProvider, type ShipmentStatusValue } from "@/lib/providers/carrier-provider"
import { sendShipmentExceptionEmail } from "@/lib/email"

/** Human-readable reference like "EAC-2026-000001" — EAC prefix, current year, sequential per org. */
export async function nextShipmentReference(orgId: string) {
  const db = tenantDb(orgId)
  const year = new Date().getFullYear()
  const count = await db.shipment.count()
  return `EAC-${year}-${String(count + 1).padStart(6, "0")}`
}

/**
 * Simple boolean trigger for "send an exception alert now" — deliberately
 * not shared with lib/risk.ts's Risk Register dimension, which grades
 * severity and can report customs-hold and days-late as two separate
 * simultaneous findings; collapsing that into one reason string here would
 * lose fidelity the Risk Register needs. Same underlying conditions, two
 * different shapes for two different jobs.
 */
export function detectShipmentException(status: string, eta: Date | null): { reason: string } | null {
  if (status === "CUSTOMS") return { reason: "Held at customs" }
  if (eta && eta.getTime() < Date.now()) {
    const daysLate = Math.round((Date.now() - eta.getTime()) / 86_400_000)
    return { reason: `${daysLate} day(s) past ETA` }
  }
  return null
}

/** Shared by the manual shipment detail page and the AI chat assistant's confirmed proposals — same write path, same audit trail either way. */
export async function advanceShipmentMilestone(orgId: string, userId: string, shipmentId: string) {
  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId }, include: { po: { select: { poNumber: true } } } })
  if (!shipment) throw new Error("Shipment not found")

  const provider = getCarrierProvider()
  const update = provider.nextMilestone(shipment.status as ShipmentStatusValue, {
    originPort: shipment.originPort,
    destPort: shipment.destPort,
  })
  if (!update) throw new Error("Shipment has already reached its final milestone")

  const [updatedShipment] = await Promise.all([
    db.shipment.update({ where: { id: shipmentId }, data: { status: update.status } }),
    db.shipmentMilestone.create({
      data: { shipmentId, status: update.status, location: update.location, note: update.note },
    }),
  ])

  const shipmentLabel = shipment.referenceNumber ?? `#${shipmentId.slice(-6)}`

  const orgUsers = await db.user.findMany({ where: { status: "active" }, select: { id: true, email: true } })
  await db.notification.createMany({
    data: orgUsers.map((u) => ({
      orgId,
      userId: u.id,
      type: "shipment_milestone",
      message: `Shipment ${shipmentLabel} moved to ${update.status.replaceAll("_", " ")}${update.location ? ` (${update.location})` : ""}`,
    })),
  })

  const exception = detectShipmentException(update.status, shipment.eta)
  if (exception) {
    await db.notification.createMany({
      data: orgUsers.map((u) => ({
        orgId,
        userId: u.id,
        type: "shipment_exception",
        message: `Shipment ${shipment.po?.poNumber ?? shipmentLabel} needs attention: ${exception.reason}`,
      })),
    })
    await sendShipmentExceptionEmail(
      orgUsers.map((u) => u.email),
      {
        shipmentId,
        poNumber: shipment.po?.poNumber ?? null,
        status: update.status,
        reason: exception.reason,
        originPort: shipment.originPort,
        destPort: shipment.destPort,
        eta: shipment.eta?.toISOString().slice(0, 10) ?? null,
      }
    )
  }

  await logAudit({
    orgId,
    userId,
    action: "milestone_advance",
    entityType: "Shipment",
    entityId: shipmentId,
    before: { status: shipment.status },
    after: { status: update.status, location: update.location, exceptionAlerted: !!exception },
  })

  return updatedShipment
}
