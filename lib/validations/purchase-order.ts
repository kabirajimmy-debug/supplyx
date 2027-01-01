import { z } from "zod"

const optionalText = z.string().optional()
const optionalPercent = z.number().min(0).max(100).optional()

export const poLineSchema = z.object({
  productId: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  qty: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  uom: optionalText,
  discountPercent: optionalPercent,
  taxRatePercent: optionalPercent,
  requestedDate: optionalText,
})

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  quotationId: z.string().optional().or(z.literal("")),
  incoterms: z.string().optional(),
  currency: z.string(),
  isBlanket: z.boolean(),
  lines: z.array(poLineSchema).min(1, "Add at least one line"),

  // International details — all optional so older callers keep working
  orderDate: optionalText,
  requestedDeliveryDate: optionalText,
  deliveryWarehouseId: optionalText,
  deliveryAddress: optionalText,
  incotermLocation: optionalText,
  paymentTerms: optionalText,
  buyerContactName: optionalText,
  buyerContactEmail: z.string().email("Enter a valid email").optional().or(z.literal("")),
  supplierReference: optionalText,
  contractId: optionalText,
  shippingCost: z.number().nonnegative().optional(),
  exchangeRate: z.number().positive().optional(),
  notes: optionalText,
  termsAndConditions: optionalText,
})

export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>

export const fromQuotationSchema = z.object({ quotationId: z.string() })

export const acknowledgePoSchema = z.object({
  acknowledgementRef: z.string().optional(),
  promisedDeliveryDate: z.string().optional(),
  acknowledgedAt: z.string().optional(),
})
export type AcknowledgePoInput = z.infer<typeof acknowledgePoSchema>
