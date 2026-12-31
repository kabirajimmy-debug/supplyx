import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import type { MaintenanceVendorInput, assignVendorSchema } from "@/lib/validations/vendors"
import type { z } from "zod"

export async function createMaintenanceVendor(orgId: string, userId: string, data: MaintenanceVendorInput) {
  const db = tenantDb(orgId)
  const vendor = await db.maintenanceVendor.create({
    data: {
      orgId,
      name: data.name,
      contactPerson: data.contactPerson || null,
      phone: data.phone || null,
      email: data.email || null,
      serviceCategory: data.serviceCategory || null,
      specialization: data.specialization || null,
      contractDetails: data.contractDetails || null,
      performanceRating: data.performanceRating,
    },
  })
  await logAudit({ orgId, userId, action: "create", entityType: "MaintenanceVendor", entityId: vendor.id, after: vendor })
  return vendor
}

export async function assignVendorToWorkOrder(orgId: string, userId: string, workOrderId: string, data: z.infer<typeof assignVendorSchema>) {
  const db = tenantDb(orgId)
  const before = await db.maintenanceWorkOrder.findUnique({ where: { id: workOrderId } })
  if (!before) throw new Error("Work order not found")

  const updated = await db.maintenanceWorkOrder.update({
    where: { id: workOrderId },
    data: { vendorId: data.vendorId, vendorCost: data.vendorCost, otherCost: data.otherCost },
  })
  await logAudit({
    orgId,
    userId,
    action: "assign_vendor",
    entityType: "MaintenanceWorkOrder",
    entityId: workOrderId,
    before: { vendorId: before.vendorId },
    after: { vendorId: updated.vendorId },
  })
  return updated
}
