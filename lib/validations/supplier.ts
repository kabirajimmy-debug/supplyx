import { z } from "zod"

export const supplierContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  title: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  isPrimary: z.boolean(),
})

export const supplierSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  country: z.string().min(1, "Country is required"),
  address: z.string().optional(),
  website: z.string().url().optional().or(z.literal("")),
  moq: z.number().int().nonnegative().optional(),
  leadTimeDays: z.number().int().nonnegative().optional(),
  incoterms: z.string().optional(),
  currency: z.string().optional(),
  bankName: z.string().optional(),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankSwiftCode: z.string().optional(),
  bankCountry: z.string().optional(),
  bankIban: z.string().optional(),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  contacts: z.array(supplierContactSchema),
})

export type SupplierInput = z.infer<typeof supplierSchema>
export type SupplierContactInput = z.infer<typeof supplierContactSchema>

export const SUPPLIER_STATUS_ORDER = [
  "APPLICATION",
  "VERIFICATION",
  "DOCUMENT_REVIEW",
  "APPROVAL",
  "ACTIVE",
] as const

export const supplierTransitionSchema = z.object({
  status: z.enum(["APPLICATION", "VERIFICATION", "DOCUMENT_REVIEW", "APPROVAL", "ACTIVE", "REJECTED", "SUSPENDED"]),
  note: z.string().optional(),
})
