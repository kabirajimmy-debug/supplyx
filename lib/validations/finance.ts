import { z } from "zod"

const optionalText = z.string().optional()
const optionalPercent = z.number().min(0).max(100).optional()

export const supplierInvoiceLineSchema = z.object({
  poLineId: z.string().optional().or(z.literal("")),
  productId: optionalText,
  description: optionalText,
  qty: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  uom: optionalText,
  discountPercent: optionalPercent,
  taxRatePercent: optionalPercent,
})

export const supplierInvoiceSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  poId: z.string().optional().or(z.literal("")),
  invoiceNumber: z.string().trim().min(1, "Invoice number is required"),
  /** Used only when no lines are given; otherwise the total is computed from the lines. */
  amount: z.number().nonnegative(),
  currency: z.string(),
  dueDate: z.string().optional().or(z.literal("")),
  lines: z.array(supplierInvoiceLineSchema),

  type: z.enum(["INVOICE", "CREDIT_NOTE"]).optional(),
  creditedInvoiceId: optionalText,
  invoiceDate: optionalText,
  receivedDate: optionalText,
  supplyDate: optionalText,
  paymentTerms: optionalText,
  supplierTaxId: optionalText,
  buyerTaxId: optionalText,
  shippingCost: z.number().nonnegative().optional(),
  withholdingTaxPercent: optionalPercent,
  exchangeRate: z.number().positive().optional(),
  fileUrl: optionalText,
  fileName: optionalText,
  notes: optionalText,
  fiscalDocumentNumber: optionalText,
  fiscalVerificationCode: optionalText,
  fiscalDeviceNumber: optionalText,
})

export type SupplierInvoiceInput = z.infer<typeof supplierInvoiceSchema>

export const budgetSchema = z.object({
  categoryId: z.string().min(1),
  period: z.string().min(1),
  amount: z.number().nonnegative(),
})

export type BudgetInput = z.infer<typeof budgetSchema>
