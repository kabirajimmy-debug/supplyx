import { z } from "zod"

// Client-safe: lib/supply-network.ts is server-only (Prisma), so the shared constants live here.
export const SITE_TYPES = [
  { value: "HEADQUARTERS", label: "Headquarters" },
  { value: "FACTORY", label: "Factory / plant" },
  { value: "WAREHOUSE", label: "Warehouse" },
  { value: "DISTRIBUTION_CENTER", label: "Distribution centre" },
  { value: "FARM", label: "Farm / plantation" },
  { value: "MINE", label: "Mine / quarry" },
  { value: "PORT_FACILITY", label: "Port facility" },
  { value: "OFFICE", label: "Office" },
  { value: "OTHER", label: "Other" },
] as const

export const LINK_CRITICALITY = ["LOW", "MEDIUM", "HIGH"] as const

export const supplierSiteSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  type: z.enum(SITE_TYPES.map((t) => t.value) as [string, ...string[]]),
  country: z.string().trim().min(2, "Country is required"),
  city: z.string().optional(),
  address: z.string().optional(),
  capacity: z.string().optional(),
  employees: z.number().int().nonnegative().optional(),
  certifications: z.string().optional(),
  isPrimary: z.boolean().optional(),
})
export type SupplierSiteInput = z.infer<typeof supplierSiteSchema>

export const supplierLinkSchema = z.object({
  subSupplierId: z.string().min(1, "Choose the sub-supplier"),
  material: z.string().optional(),
  criticality: z.enum(LINK_CRITICALITY),
  sharePercent: z.number().min(0).max(100).optional(),
  notes: z.string().optional(),
})
export type SupplierLinkInput = z.infer<typeof supplierLinkSchema>

export const productSourceSchema = z.object({
  supplierId: z.string().min(1, "Choose a supplier"),
  siteId: z.string().optional(),
  isPreferred: z.boolean().optional(),
  sharePercent: z.number().min(0).max(100).optional(),
  unitPrice: z.number().nonnegative().optional(),
  currency: z.string().optional(),
  leadTimeDays: z.number().int().nonnegative().optional(),
  moq: z.number().nonnegative().optional(),
  supplierSku: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  notes: z.string().optional(),
})
export type ProductSourceInput = z.infer<typeof productSourceSchema>
