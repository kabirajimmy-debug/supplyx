import { z } from "zod"

export const companyProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  address: z.string().optional(),
  country: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  taxId: z.string().optional(),
})

export type CompanyProfileInput = z.infer<typeof companyProfileSchema>
