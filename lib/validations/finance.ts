import { z } from "zod"

export const supplierInvoiceLineSchema = z.object({
  poLineId: z.string().optional().or(z.literal("")),
  qty: z.number().positive(),
  unitPrice: z.number().nonnegative(),
})

export const supplierInvoiceSchema = z.object({
  supplierId: z.string().min(1),
  poId: z.string().optional().or(z.literal("")),
  invoiceNumber: z.string().min(1),
  amount: z.number().nonnegative(),
  currency: z.string(),
  dueDate: z.string().optional().or(z.literal("")),
  lines: z.array(supplierInvoiceLineSchema),
})

export type SupplierInvoiceInput = z.infer<typeof supplierInvoiceSchema>

export const budgetSchema = z.object({
  categoryId: z.string().min(1),
  period: z.string().min(1),
  amount: z.number().nonnegative(),
})

export type BudgetInput = z.infer<typeof budgetSchema>
