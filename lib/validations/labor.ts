import { z } from "zod"

export const laborEntrySchema = z.object({
  technicianId: z.string().min(1, "Please select a technician."),
  startTime: z.string().min(1, "Please enter a start time."),
  endTime: z.string().optional().or(z.literal("")),
  hourlyRate: z.number().nonnegative().optional(),
})

export type LaborEntryInput = z.infer<typeof laborEntrySchema>
