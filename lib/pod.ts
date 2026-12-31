import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import type { CheckpointInput, ProofOfDeliveryInput } from "@/lib/validations/pod"

/** Real GPS from the recorder's own device (browser Geolocation API) or a manually entered point — see ShipmentCheckpoint's doc comment in schema.prisma. */
export async function recordCheckpoint(orgId: string, userId: string, shipmentId: string, data: CheckpointInput) {
  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) throw new Error("Shipment not found")

  const checkpoint = await db.shipmentCheckpoint.create({
    data: { shipmentId, lat: data.lat, lng: data.lng, note: data.note, recordedById: userId },
  })

  await logAudit({ orgId, userId, action: "log_checkpoint", entityType: "Shipment", entityId: shipmentId, after: checkpoint })
  return checkpoint
}

export async function recordShipmentProofOfDelivery(orgId: string, userId: string, shipmentId: string, data: ProofOfDeliveryInput) {
  const db = tenantDb(orgId)
  const shipment = await db.shipment.findUnique({ where: { id: shipmentId } })
  if (!shipment) throw new Error("Shipment not found")

  const existing = await db.proofOfDelivery.findUnique({ where: { shipmentId } })
  if (existing) throw new Error("Proof of delivery already recorded for this shipment")

  const pod = await db.proofOfDelivery.create({
    data: {
      orgId,
      shipmentId,
      signatureDataUrl: data.signatureDataUrl,
      signedByName: data.signedByName,
      photoUrl: data.photoUrl,
      gpsLat: data.gpsLat,
      gpsLng: data.gpsLng,
      quantityDelivered: data.quantityDelivered,
      damageNotes: data.damageNotes,
      recordedById: userId,
    },
  })

  if (shipment.status !== "DELIVERED") {
    await db.shipment.update({ where: { id: shipmentId }, data: { status: "DELIVERED" } })
    await db.shipmentMilestone.create({
      data: { shipmentId, status: "DELIVERED", note: "Proof of delivery captured" },
    })
  }

  await logAudit({ orgId, userId, action: "record_pod", entityType: "Shipment", entityId: shipmentId, after: { podId: pod.id } })
  return pod
}

export async function recordTransportJobProofOfDelivery(orgId: string, userId: string, jobId: string, data: ProofOfDeliveryInput) {
  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new Error("Transport job not found")

  const existing = await db.proofOfDelivery.findUnique({ where: { transportJobId: jobId } })
  if (existing) throw new Error("Proof of delivery already recorded for this job")

  const pod = await db.proofOfDelivery.create({
    data: {
      orgId,
      transportJobId: jobId,
      signatureDataUrl: data.signatureDataUrl,
      signedByName: data.signedByName,
      photoUrl: data.photoUrl,
      gpsLat: data.gpsLat,
      gpsLng: data.gpsLng,
      quantityDelivered: data.quantityDelivered,
      damageNotes: data.damageNotes,
      recordedById: userId,
    },
  })

  if (job.status !== "COMPLETED") {
    await db.transportJob.update({ where: { id: jobId }, data: { status: "COMPLETED" } })
  }

  await logAudit({ orgId, userId, action: "record_pod", entityType: "TransportJob", entityId: jobId, after: { podId: pod.id } })
  return pod
}
