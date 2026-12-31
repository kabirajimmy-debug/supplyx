import { z } from "zod"
import { optionalHsCodeField } from "@/lib/hs-codes"

export const CUSTOMS_DECLARATION_TYPES = ["IMPORT", "EXPORT", "TRANSIT"] as const

/** Linear workflow position — see CustomsDeclaration.status in schema.prisma. `onHold` is a separate flag, not a status value. */
export const CUSTOMS_DECLARATION_STATUSES = [
  "DRAFT",
  "DOCUMENTS_ATTACHED",
  "VALIDATED",
  "SUBMITTED",
  "UNDER_ASSESSMENT",
  "AWAITING_PAYMENT",
  "UNDER_REVIEW",
  "RELEASED",
  "CLEARED",
  "CANCELLED",
] as const

export const DECLARANT_REPRESENTATION_TYPES = ["SELF", "DIRECT", "INDIRECT"] as const

export const CUSTOMS_DECLARATION_PAYMENT_STATUSES = [
  "UNASSESSED",
  "ASSESSED",
  "AWAITING_PAYMENT",
  "PARTIALLY_PAID",
  "PAID",
  "HELD",
  "RELEASED",
] as const

export const CUSTOMS_DECLARATION_DOCUMENT_TYPES = [
  "certificate_of_origin",
  "commercial_invoice",
  "packing_list",
  "bill_of_lading",
  "airway_bill",
  "insurance_certificate",
  "import_permit",
  "export_permit",
  "inspection_certificate",
  "phytosanitary_certificate",
  "duty_receipt",
  "assessment_notice",
  "payment_receipt",
  "release_order",
  "authority_response",
  "other",
] as const

export const customsDeclarationLineSchema = z.object({
  itemNumber: z.number().int().positive(),
  productId: z.string().optional().or(z.literal("")),
  poLineId: z.string().optional().or(z.literal("")),
  shipmentCargoLineId: z.string().optional().or(z.literal("")),

  description: z.string().min(1, "Description is required"),
  marksAndNumbers: z.string().optional(),
  packageType: z.string().optional(),
  numberOfPackages: z.number().int().nonnegative().optional(),
  containerNumber: z.string().optional(),
  hsCode: optionalHsCodeField(),
  hsDescription: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  countryOfExport: z.string().optional(),
  qty: z.number().positive(),
  unit: z.string(),
  grossWeightKg: z.number().nonnegative().optional(),
  netWeightKg: z.number().nonnegative().optional(),
  volumeCbm: z.number().nonnegative().optional(),
  supplementaryQty: z.number().nonnegative().optional(),
  supplementaryUnit: z.string().optional(),
  dangerousGoods: z.boolean(),

  procedureCode: z.string().optional(),
  preferenceCode: z.string().optional(),
  quotaCode: z.string().optional(),
  previousDocumentRef: z.string().optional(),
  supportingDocumentRef: z.string().optional(),
  permitReference: z.string().optional(),
  requiredPermits: z.string().optional(),
  importRestrictions: z.string().optional(),
  incoterm: z.string().optional(),

  invoiceValue: z.number().nonnegative().optional(),
  invoiceCurrency: z.string().optional(),
  exchangeRate: z.number().positive().optional(),

  dutyRatePercent: z.number().nonnegative().optional(),
  vatRatePercent: z.number().nonnegative().optional(),
  exciseRatePercent: z.number().nonnegative().optional(),
  otherLevyRatePercent: z.number().nonnegative().optional(),
  otherLevyLabel: z.string().optional(),
})

export type CustomsDeclarationLineInput = z.infer<typeof customsDeclarationLineSchema>

export const customsDeclarationSchema = z.object({
  declarationType: z.enum(CUSTOMS_DECLARATION_TYPES),
  declarationModel: z.string().optional(),
  shipmentId: z.string().optional().or(z.literal("")),

  officeOfDestination: z.string().optional(),
  officeOfDestinationCode: z.string().optional(),
  officeOfEntry: z.string().optional(),
  borderCrossing: z.string().optional(),
  portOfLoading: z.string().optional(),
  portOfDischarge: z.string().optional(),
  placeOfLoading: z.string().optional(),
  placeOfUnloading: z.string().optional(),
  countryOfExport: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  countryOfDestination: z.string().optional(),
  customsProcedureCode: z.string().optional(),
  previousDocumentReference: z.string().optional(),

  exporterSupplierId: z.string().optional().or(z.literal("")),
  exporterName: z.string().optional(),
  exporterAddress: z.string().optional(),
  exporterCity: z.string().optional(),
  exporterCountry: z.string().optional(),
  exporterTaxId: z.string().optional(),
  exporterContact: z.string().optional(),

  consigneeName: z.string().optional(),
  consigneeAddress: z.string().optional(),
  consigneeCity: z.string().optional(),
  consigneeCountry: z.string().optional(),
  consigneeTaxId: z.string().optional(),
  consigneeContact: z.string().optional(),

  declarantAgentId: z.string().optional().or(z.literal("")),
  declarantName: z.string().optional(),
  declarantAddress: z.string().optional(),
  declarantTaxId: z.string().optional(),
  declarantRepresentationType: z.enum(DECLARANT_REPRESENTATION_TYPES).optional().or(z.literal("")),
  declarantLicenseNumber: z.string().optional(),
  declarationPlace: z.string().optional(),
  declarationDate: z.string().optional().or(z.literal("")),

  modeOfTransport: z.enum(["sea", "air", "road", "rail"]).optional().or(z.literal("")),
  inlandModeOfTransport: z.string().optional(),
  vehicleRegistration: z.string().optional(),
  trailerNumber: z.string().optional(),
  driverName: z.string().optional(),
  driverIdNumber: z.string().optional(),
  transportNationality: z.string().optional(),
  vesselName: z.string().optional(),
  voyageNumber: z.string().optional(),
  flightNumber: z.string().optional(),
  masterBlNumber: z.string().optional(),
  houseBlNumber: z.string().optional(),
  airWaybillNumber: z.string().optional(),
  cmrNumber: z.string().optional(),
  containerNumbers: z.string().optional(),
  sealNumbers: z.string().optional(),
  transporterCarrierId: z.string().optional().or(z.literal("")),

  incoterm: z.string().optional(),
  incotermLocation: z.string().optional(),
  natureOfTransaction: z.string().optional(),
  invoiceNumber: z.string().optional(),
  invoiceDate: z.string().optional().or(z.literal("")),
  invoiceCurrency: z.string().optional(),
  invoiceAmount: z.number().nonnegative().optional(),
  declarationCurrency: z.string().optional(),
  exchangeRate: z.number().positive().optional(),
  freightAmount: z.number().nonnegative().optional(),
  insuranceAmount: z.number().nonnegative().optional(),
  otherChargesAmount: z.number().nonnegative().optional(),
  apportionmentBasis: z.enum(["VALUE", "WEIGHT"]).optional(),

  poId: z.string().optional().or(z.literal("")),
  notes: z.string().optional(),

  lines: z.array(customsDeclarationLineSchema).min(1, "Add at least one goods item"),
})

export type CustomsDeclarationInput = z.infer<typeof customsDeclarationSchema>

/** Partial update — same shape as create minus `lines`/`declarationType`, which don't change after creation via this route (line edits go through the same nested-array replace as create; type changes require a new declaration). */
export const customsDeclarationUpdateSchema = customsDeclarationSchema
  .omit({ declarationType: true })
  .partial()
  .extend({ lines: z.array(customsDeclarationLineSchema).min(1, "Add at least one goods item").optional() })

export type CustomsDeclarationUpdateInput = z.infer<typeof customsDeclarationUpdateSchema>

export const customsDeclarationDocumentSchema = z.object({
  type: z.enum(CUSTOMS_DECLARATION_DOCUMENT_TYPES),
  fileUrl: z.string().min(1),
  fileName: z.string().min(1),
  documentNumber: z.string().optional(),
  issuingAuthority: z.string().optional(),
  issueDate: z.string().optional().or(z.literal("")),
  expiryDate: z.string().optional().or(z.literal("")),
  isMandatory: z.boolean().optional(),
  notes: z.string().optional(),
})

export type CustomsDeclarationDocumentInput = z.infer<typeof customsDeclarationDocumentSchema>

export const amendDeclarationSchema = z.object({
  amendmentReason: z.string().min(1, "An amendment reason is required"),
})

export const recordPaymentSchema = z.object({
  paymentMode: z.string().optional(),
  bankName: z.string().optional(),
  paymentReference: z.string().optional(),
  receiptNumber: z.string().optional(),
  paidAmount: z.number().nonnegative().optional(),
})

export const holdDeclarationSchema = z.object({
  holdReason: z.string().min(1, "A hold reason is required"),
})

export const cancelDeclarationSchema = z.object({
  cancelReason: z.string().min(1, "A cancellation reason is required"),
})
