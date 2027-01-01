import { z } from "zod"

const optionalText = z.string().optional()
const optionalPercent = z.number().min(0).max(100).optional()

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  legalName: optionalText,
  code: optionalText,
  country: z.string().trim().min(2, "Country is required"),
  city: optionalText,
  address: optionalText,
  postalCode: optionalText,
  shippingAddress: optionalText,
  taxId: optionalText,
  email: z.string().email("Enter a valid email").optional().or(z.literal("")),
  phone: optionalText,
  website: optionalText,
  contactName: optionalText,
  currency: optionalText,
  paymentTerms: optionalText,
  incoterm: optionalText,
  creditLimit: z.number().nonnegative().optional(),
  status: z.enum(["ACTIVE", "ON_HOLD", "INACTIVE"]).optional(),
  notes: optionalText,
})
export type CustomerInput = z.infer<typeof customerSchema>

export const salesLineSchema = z.object({
  productId: optionalText,
  description: z.string().min(1, "Description is required"),
  qty: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  uom: optionalText,
  discountPercent: optionalPercent,
  taxRatePercent: optionalPercent,
  hsCode: optionalText,
  countryOfOrigin: optionalText,
})

export const salesOrderSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  customerReference: optionalText,
  orderDate: optionalText,
  requestedDeliveryDate: optionalText,
  currency: z.string().length(3),
  exchangeRate: z.number().positive().optional(),
  incoterm: optionalText,
  incotermLocation: optionalText,
  paymentTerms: optionalText,
  shipFromWarehouseId: optionalText,
  shippingAddress: optionalText,
  shippingCost: z.number().nonnegative().optional(),
  notes: optionalText,
  lines: z.array(salesLineSchema).min(1, "Add at least one line"),
})
export type SalesOrderInput = z.infer<typeof salesOrderSchema>

export const salesInvoiceSchema = z.object({
  type: z.enum(["INVOICE", "PROFORMA", "CREDIT_NOTE"]),
  customerId: z.string().min(1, "Customer is required"),
  salesOrderId: optionalText,
  creditedInvoiceId: optionalText,
  issueDate: optionalText,
  supplyDate: optionalText,
  dueDate: optionalText,
  currency: z.string().length(3),
  exchangeRate: z.number().positive().optional(),
  paymentTerms: optionalText,
  incoterm: optionalText,
  incotermLocation: optionalText,
  customerReference: optionalText,
  shippingCost: z.number().nonnegative().optional(),
  notes: optionalText,
  servedBy: optionalText,
  lines: z.array(salesLineSchema).min(1, "Add at least one line"),
})
export type SalesInvoiceInput = z.infer<typeof salesInvoiceSchema>

/** Fiscal details copied from the tax authority's e-invoice (e.g. URA EFRIS FDN, verification code, QR). */
export const fiscalDetailsSchema = z.object({
  fiscalDocumentNumber: z.string().trim().min(1, "Fiscal Document Number is required").max(64),
  fiscalVerificationCode: z.string().trim().max(64).optional(),
  fiscalDeviceNumber: z.string().trim().max(64).optional(),
  fiscalIssuedAt: optionalText,
  fiscalQrCode: z.string().trim().max(2000).optional(),
  fiscalMode: z.enum(["Online", "Offline"]).optional(),
})
export type FiscalDetailsInput = z.infer<typeof fiscalDetailsSchema>
