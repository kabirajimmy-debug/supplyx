import { z } from "zod"
import { PAYMENT_METHODS, TAX_TYPES } from "@/lib/commerce"

export const taxRateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  country: z.string().optional(),
  type: z.enum(TAX_TYPES),
  ratePercent: z.number().min(0).max(100),
  isDefault: z.boolean().optional(),
  active: z.boolean().optional(),
})
export type TaxRateInput = z.infer<typeof taxRateSchema>

export const exchangeRateSchema = z.object({
  currency: z.string().trim().length(3, "Use a 3-letter ISO code"),
  rate: z.number().positive("Rate must be above zero"),
  rateDate: z.string().min(1, "Date is required"),
})
export type ExchangeRateInput = z.infer<typeof exchangeRateSchema>

const METHOD_CODES = PAYMENT_METHODS.map((m) => m.code) as [string, ...string[]]

export const paymentSchema = z.object({
  amount: z.number().positive("Amount must be above zero"),
  paidAt: z.string().min(1, "Payment date is required"),
  method: z.enum(METHOD_CODES),
  reference: z.string().optional(),
  exchangeRate: z.number().positive().optional(),
  notes: z.string().optional(),
})
export type PaymentInput = z.infer<typeof paymentSchema>
