import { z } from "zod"

export const maintenanceRequestSchema = z.object({
  title: z.string().min(1, "Please enter a title."),
  equipmentId: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Please describe the problem."),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  location: z.string().optional(),
  photoUrl: z.string().optional(),
})

export type MaintenanceRequestInput = z.infer<typeof maintenanceRequestSchema>

export const reviewMaintenanceRequestSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNotes: z.string().optional(),
})
