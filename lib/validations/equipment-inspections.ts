import { z } from "zod"

export const inspectionItemSchema = z.object({
  item: z.string().min(1),
  passed: z.boolean(),
  notes: z.string().optional(),
})

export const equipmentInspectionSchema = z.object({
  equipmentId: z.string().min(1, "Please select equipment."),
  condition: z.enum(["EXCELLENT", "GOOD", "FAIR", "POOR", "CRITICAL"]),
  items: z.array(inspectionItemSchema).optional(),
  notes: z.string().optional(),
})

export type EquipmentInspectionInput = z.infer<typeof equipmentInspectionSchema>
