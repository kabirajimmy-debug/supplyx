import { z } from "zod"

export const poLineSchema = z.object({
  productId: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  qty: z.number().positive(),
  unitPrice: z.number().nonnegative(),
})

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  quotationId: z.string().optional().or(z.literal("")),
  incoterms: z.string().optional(),
  currency: z.string(),
  isBlanket: z.boolean(),
  lines: z.array(poLineSchema).min(1, "Add at least one line"),
})

export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>

export const fromQuotationSchema = z.object({ quotationId: z.string() })
