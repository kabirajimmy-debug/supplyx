import { z } from "zod"

export const LANDED_COST_METHODS = [
  { value: "VALUE", label: "By value", hint: "Share in proportion to each line's cost" },
  { value: "QUANTITY", label: "By quantity", hint: "Same amount per unit received" },
  { value: "WEIGHT", label: "By weight", hint: "Uses product weights (kg)" },
] as const

export const landedCostSchema = z.object({
  description: z.string().trim().min(1, "Describe the cost").max(200),
  amount: z.coerce.number().positive("Enter an amount"),
  currency: z.string().trim().length(3),
  exchangeRate: z.coerce.number().positive().optional().nullable(),
  method: z.enum(["VALUE", "QUANTITY", "WEIGHT"]),
  shipmentId: z.string().optional().nullable(),
  freightCostIds: z.array(z.string()).max(100).optional(),
})
export type LandedCostInput = z.infer<typeof landedCostSchema>
