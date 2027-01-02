import { z } from "zod"

export const priceListSchema = z.object({
  name: z.string().trim().min(2, "Name the price list").max(120),
  currency: z.string().trim().length(3),
  active: z.boolean().default(true),
  validFrom: z.string().optional().nullable(),
  validTo: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z
    .array(z.object({ productId: z.string().min(1), minQty: z.coerce.number().positive().default(1), unitPrice: z.coerce.number().min(0), discountPercent: z.coerce.number().min(0).max(100).optional().nullable() }))
    .max(5000)
    .default([]),
  customerIds: z.array(z.string()).max(5000).default([]),
})
export type PriceListInput = z.infer<typeof priceListSchema>
