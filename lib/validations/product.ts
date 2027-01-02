import { z } from "zod"
import { optionalHsCodeField } from "@/lib/hs-codes"

export const productSchema = z.object({
  sku: z.string().min(1, "SKU is required"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  status: z.enum(["DRAFT", "ACTIVE", "DISCONTINUED"]),
  categoryId: z.string().optional().or(z.literal("")),
  description: z.string().optional(),
  uom: z.string(),
  hsCode: optionalHsCodeField(),
  countryOfOrigin: z.string().optional(),
  barcode: z.string().optional(),
  weightKg: z.number().nonnegative().optional(),
  cost: z.number().nonnegative().optional(),
  sellingPrice: z.number().nonnegative().optional(),
  batchTracked: z.boolean(),
  inspectOnReceipt: z.boolean().optional(),
  efrisCommodityCode: z.string().trim().max(30).regex(/^\d*$/, "Digits only").optional(),
  serialTracked: z.boolean(),
  supplierId: z.string().optional().or(z.literal("")),
})

export type ProductInput = z.infer<typeof productSchema>

export const productCategorySchema = z.object({
  name: z.string().min(1, "Name is required"),
  parentId: z.string().optional().or(z.literal("")),
})

export type ProductCategoryInput = z.infer<typeof productCategorySchema>
