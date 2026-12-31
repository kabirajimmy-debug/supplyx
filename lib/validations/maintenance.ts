import { z } from "zod"

export const equipmentSchema = z.object({
  name: z.string().min(1, "Please enter an equipment name."),
  category: z.string().optional(),
  manufacturer: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  criticality: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  workCenterId: z.string().optional().or(z.literal("")),
  location: z.string().optional(),
  purchaseDate: z.string().optional().or(z.literal("")),
  installationDate: z.string().optional().or(z.literal("")),
  warrantyExpiry: z.string().optional().or(z.literal("")),
  purchaseCost: z.number().nonnegative().optional(),
})

export type EquipmentInput = z.infer<typeof equipmentSchema>

export const equipmentStatusSchema = z.object({
  status: z.enum(["OPERATIONAL", "DOWN", "MAINTENANCE", "SCHEDULED_MAINTENANCE", "RETIRED"]),
})

// equipmentId previously had no `.or(z.literal(""))` escape hatch, unlike its
// sibling optional fields below — since the form's default value is `""`
// (an unselected Select), that mismatch is what produced the "Too small:
// expected string to have >=1 characters" error visible before any user
// interaction. A friendly message plus the same empty-string tolerance as
// its siblings fixes both the premature error and the technical wording;
// the RHF form itself is set to validate onTouched/onSubmit, not on mount.
export const workOrderSchema = z.object({
  equipmentId: z.string().min(1, "Please select equipment."),
  title: z.string().optional(),
  type: z.enum(["PM", "CM"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  description: z.string().optional(),
  requestedAt: z.string().optional().or(z.literal("")),
  scheduledAt: z.string().optional().or(z.literal("")),
  scheduledCompletionAt: z.string().optional().or(z.literal("")),
  estimatedHours: z.number().positive().optional(),
  recurrenceDays: z.number().int().positive().optional(),
  technicianId: z.string().optional().or(z.literal("")),
})

export type WorkOrderInput = z.infer<typeof workOrderSchema>

export const workOrderStatusSchema = z.object({
  status: z.enum(["DRAFT", "REQUESTED", "APPROVED", "SCHEDULED", "IN_PROGRESS", "WAITING_FOR_PARTS", "ON_HOLD", "CANCELLED"]),
})

export const completeWorkOrderSchema = z.object({
  resolutionNotes: z.string().optional(),
  actualHours: z.number().positive().optional(),
})

export const sparePartUsageSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  qty: z.number().positive(),
})

export type SparePartUsageInput = z.infer<typeof sparePartUsageSchema>

export const downtimeLogSchema = z.object({
  equipmentId: z.string().min(1),
  reason: z.string().optional(),
})
