import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { nextWorkOrderNumber } from "@/lib/maintenance"
import type { EquipmentInspectionInput } from "@/lib/validations/equipment-inspections"

/** Records an inspection; a CRITICAL result automatically opens a CM work order so a critical failure is never just a silent log entry. */
export async function createEquipmentInspection(orgId: string, userId: string, data: EquipmentInspectionInput) {
  const db = tenantDb(orgId)
  const equipment = await db.equipment.findUnique({ where: { id: data.equipmentId } })
  if (!equipment) throw new Error("Equipment not found")

  let generatedWorkOrderId: string | null = null
  if (data.condition === "CRITICAL") {
    const workOrder = await db.maintenanceWorkOrder.create({
      data: {
        orgId,
        workOrderNumber: await nextWorkOrderNumber(orgId),
        title: `Critical inspection finding — ${equipment.name}`,
        equipmentId: data.equipmentId,
        type: "CM",
        status: "SCHEDULED",
        priority: "CRITICAL",
        description: data.notes || "Equipment inspection flagged a critical condition.",
      },
    })
    await db.equipment.updateMany({
      where: { id: data.equipmentId, status: { notIn: ["DOWN", "RETIRED"] } },
      data: { status: "MAINTENANCE" },
    })
    generatedWorkOrderId = workOrder.id
  }

  const inspection = await db.equipmentInspection.create({
    data: {
      orgId,
      equipmentId: data.equipmentId,
      inspectedById: userId,
      condition: data.condition,
      items: data.items ?? undefined,
      notes: data.notes || null,
      generatedWorkOrderId,
    },
  })

  await logAudit({
    orgId,
    userId,
    action: "create",
    entityType: "EquipmentInspection",
    entityId: inspection.id,
    after: inspection,
  })

  return inspection
}
