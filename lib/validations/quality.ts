import { z } from "zod"

export const inspectionSchema = z.object({
  type: z.enum(["INCOMING", "IN_PROCESS", "FINAL"]),
  referenceType: z.string().min(1),
  referenceId: z.string().min(1),
  result: z.enum(["PASS", "FAIL"]),
  notes: z.string().optional(),
  supplierId: z.string().optional().or(z.literal("")),
  productId: z.string().optional().or(z.literal("")),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
})

export type InspectionInput = z.infer<typeof inspectionSchema>

export const correctiveActionSchema = z.object({
  description: z.string().min(1),
  assignedToId: z.string().optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")),
})

export type CorrectiveActionInput = z.infer<typeof correctiveActionSchema>
