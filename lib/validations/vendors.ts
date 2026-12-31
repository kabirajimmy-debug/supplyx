import { z } from "zod"

export const maintenanceVendorSchema = z.object({
  name: z.string().min(1, "Please enter a vendor name."),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  serviceCategory: z.string().optional(),
  specialization: z.string().optional(),
  contractDetails: z.string().optional(),
  performanceRating: z.number().min(0).max(5).optional(),
})

export type MaintenanceVendorInput = z.infer<typeof maintenanceVendorSchema>

export const assignVendorSchema = z.object({
  vendorId: z.string().nullable(),
  vendorCost: z.number().nonnegative().nullable().optional(),
  otherCost: z.number().nonnegative().nullable().optional(),
})
