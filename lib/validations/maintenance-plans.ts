import { z } from "zod"

export const checklistItemSchema = z.object({ description: z.string().min(1) })

export const maintenancePlanSchema = z.object({
  name: z.string().min(1, "Please enter a plan name."),
  equipmentId: z.string().min(1, "Please select equipment."),
  taskDescription: z.string().optional(),
  checklistTemplate: z.array(checklistItemSchema).optional(),
  frequencyType: z.enum(["TIME", "USAGE"]),
  frequencyDays: z.number().int().positive().optional(),
  frequencyUsage: z.number().int().positive().optional(),
  usageUnit: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  technicianId: z.string().optional().or(z.literal("")),
  estimatedHours: z.number().positive().optional(),
  active: z.boolean(),
})

export type MaintenancePlanInput = z.infer<typeof maintenancePlanSchema>
