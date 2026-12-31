import { z } from "zod"

export const technicianProfileSchema = z.object({
  userId: z.string().min(1, "Please select a user."),
  employeeId: z.string().optional(),
  skills: z.array(z.string()),
  certifications: z.array(z.string()),
  phone: z.string().optional(),
})

export type TechnicianProfileInput = z.infer<typeof technicianProfileSchema>

export const maintenanceTeamSchema = z.object({
  name: z.string().min(1, "Please enter a team name."),
  specialization: z.string().optional(),
  leaderId: z.string().optional().or(z.literal("")),
})

export type MaintenanceTeamInput = z.infer<typeof maintenanceTeamSchema>

export const addTeamMemberSchema = z.object({
  technicianId: z.string().min(1),
})
