import { z } from "zod"

export const requisitionLineSchema = z.object({
  productId: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  qty: z.number().positive("Qty must be greater than 0"),
  uom: z.string(),
  targetPrice: z.number().nonnegative().optional(),
})

export const requisitionSchema = z.object({
  department: z.string().optional(),
  currency: z.string(),
  justification: z.string().optional(),
  lines: z.array(requisitionLineSchema).min(1, "Add at least one line"),
})

export type RequisitionInput = z.infer<typeof requisitionSchema>

export const rfqLineSchema = z.object({
  productId: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  specification: z.string().optional(),
  qty: z.number().positive(),
  uom: z.string(),
})

export const rfqSchema = z.object({
  title: z.string().min(2, "Title is required"),
  requisitionId: z.string().optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")),
  deliveryLocation: z.string().optional(),
  requiredDeliveryDate: z.string().optional().or(z.literal("")),
  paymentTermsRequested: z.string().optional(),
  incoterm: z.string().optional(),
  quotationValidityDays: z.number().int().positive().optional(),
  // Trading Community — default PRIVATE (unchanged behavior); COMMUNITY or
  // SELECTED_PARTNERS additionally opens this RFQ to other platform
  // organizations via /dashboard/trading-community/rfqs, alongside the
  // private supplier invites below which are always required regardless.
  visibility: z.enum(["PRIVATE", "COMMUNITY", "SELECTED_PARTNERS"]).optional(),
  supplierIds: z.array(z.string()).min(1, "Invite at least one supplier"),
  lines: z.array(rfqLineSchema).min(1, "Add at least one line"),
})

export type RfqInput = z.infer<typeof rfqSchema>

export const publicQuotationLineSchema = z.object({
  rfqLineId: z.string().min(1),
  unitPrice: z.number().nonnegative(),
  leadTimeDays: z.number().int().nonnegative().optional(),
  moq: z.number().int().nonnegative().optional(),
})

export const publicQuotationSchema = z.object({
  currency: z.string().default("USD"),
  validUntil: z.string().optional().or(z.literal("")),
  lines: z.array(publicQuotationLineSchema).min(1, "Quote at least one line"),
})

export type PublicQuotationInput = z.infer<typeof publicQuotationSchema>

export const quotationLineSchema = z.object({
  rfqLineId: z.string(),
  unitPrice: z.number().nonnegative(),
  leadTimeDays: z.number().int().nonnegative().optional(),
  moq: z.number().int().nonnegative().optional(),
})

export const quotationSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  currency: z.string(),
  validUntil: z.string().optional().or(z.literal("")),
  // Landed-cost breakdown for comparing suppliers before committing to a PO.
  originInlandCost: z.number().nonnegative().optional(),
  freightCost: z.number().nonnegative().optional(),
  insuranceCost: z.number().nonnegative().optional(),
  dutyCost: z.number().nonnegative().optional(),
  portChargesCost: z.number().nonnegative().optional(),
  destinationInlandCost: z.number().nonnegative().optional(),
  lines: z.array(quotationLineSchema).min(1),
})

export type QuotationInput = z.infer<typeof quotationSchema>

export const contractItemSchema = z.object({
  productId: z.string().optional(),
  description: z.string().min(1, "Description is required"),
  unitPrice: z.number().nonnegative(),
  uom: z.string().optional(),
  minQty: z.number().nonnegative().optional(),
  maxQty: z.number().nonnegative().optional(),
  leadTimeDays: z.number().int().nonnegative().optional(),
})

export const contractSchema = z
  .object({
    supplierId: z.string().min(1, "Supplier is required"),
    title: z.string().min(2, "Title is required"),
    type: z.string(),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    value: z.number().nonnegative().optional(),
    currency: z.string().optional(),
    terms: z.string().optional(),

    // International contract details — all optional
    status: z.enum(["DRAFT", "ACTIVE"]).optional(),
    contractNumber: z.string().optional(),
    ownerName: z.string().optional(),
    paymentTerms: z.string().optional(),
    incoterm: z.string().optional(),
    incotermLocation: z.string().optional(),
    governingLaw: z.string().optional(),
    jurisdiction: z.string().optional(),
    disputeResolution: z.string().optional(),
    autoRenew: z.boolean().optional(),
    renewalTermMonths: z.number().int().positive().max(120).optional(),
    noticePeriodDays: z.number().int().nonnegative().max(3650).optional(),
    priceAdjustment: z.string().optional(),
    liabilityCap: z.number().nonnegative().optional(),
    penaltyClause: z.string().optional(),
    serviceLevels: z.string().optional(),
    buyerSignatoryName: z.string().optional(),
    buyerSignatoryTitle: z.string().optional(),
    supplierSignatoryName: z.string().optional(),
    supplierSignatoryTitle: z.string().optional(),
    signedAt: z.string().optional(),
    documentUrl: z.string().optional(),
    documentName: z.string().optional(),
    items: z.array(contractItemSchema).optional(),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  })

export type ContractInput = z.infer<typeof contractSchema>

export const goodsReceiptSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  notes: z.string().optional(),
  lines: z.array(
    z.object({
      poLineId: z.string(),
      qtyReceived: z.number().nonnegative(),
      condition: z.string().optional(),
      lotNumber: z.string().trim().max(60).optional().nullable(),
      expiryDate: z.string().optional().nullable(),
    })
  ),
})

export type GoodsReceiptInput = z.infer<typeof goodsReceiptSchema>
