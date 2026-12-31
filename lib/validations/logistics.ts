import { z } from "zod"
import { isValidHsCodeFormat, optionalHsCodeField, HS_CODE_FORMAT_MESSAGE } from "@/lib/hs-codes"

export const INCOTERMS = ["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"] as const
export const SHIPMENT_TYPES = ["IMPORT", "EXPORT", "DOMESTIC", "TRANSFER"] as const

/** The customs movement type — determines which procedure/documents apply. */
export const CUSTOMS_REGIMES = [
  "IMPORT_HOME_CONSUMPTION",
  "EXPORT",
  "TRANSIT",
  "WAREHOUSING",
  "TEMPORARY_IMPORTATION",
  "RE_EXPORT",
  "EAC_TRANSFER",
] as const

/** End-to-end customs progress tracker shown on a shipment's Customs & Trade Compliance card. */
export const CUSTOMS_STATUSES = [
  "DRAFT",
  "DOCUMENTS_PENDING",
  "AWAITING_BROKER_REVIEW",
  "SUBMITTED_TO_CUSTOMS",
  "CUSTOMS_QUERY",
  "INSPECTION_REQUIRED",
  "AWAITING_PAYMENT",
  "CUSTOMS_RELEASED",
  "CLEARED_FOR_EXIT",
  "IN_TRANSIT",
  "ARRIVED_AT_DESTINATION",
  "CUSTOMS_CLOSURE_COMPLETE",
] as const

export const containerSchema = z.object({
  containerNo: z.string().min(1, "Container number is required"),
  sealNo: z.string().optional(),
  containerType: z.string().optional(),
  containerSize: z.string().optional(),
  grossWeightKg: z.number().nonnegative().optional(),
  tareWeightKg: z.number().nonnegative().optional(),
  vgmKg: z.number().nonnegative().optional(),
  loadingDate: z.string().optional().or(z.literal("")),
  status: z.enum(["EMPTY", "LOADED"]).optional().or(z.literal("")),
  condition: z.string().optional(),
  temperatureC: z.number().optional(),
  currentLocation: z.string().optional(),
})

export const shipmentCargoLineSchema = z.object({
  productId: z.string().optional().or(z.literal("")),
  poLineId: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  qty: z.number().positive(),
  unit: z.string(),
  grossWeightKg: z.number().nonnegative().optional(),
  netWeightKg: z.number().nonnegative().optional(),
  volumeCbm: z.number().nonnegative().optional(),
  hsCode: optionalHsCodeField(),
  hsDescription: z.string().optional(),
  dutyRatePercent: z.number().nonnegative().optional(),
  vatRatePercent: z.number().nonnegative().optional(),
  exciseRatePercent: z.number().nonnegative().optional(),
  requiredPermits: z.string().optional(),
  importRestrictions: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  packageType: z.string().optional(),
  numberOfPackages: z.number().int().nonnegative().optional(),
  dangerousGoods: z.boolean(),
})

export type ShipmentCargoLineInput = z.infer<typeof shipmentCargoLineSchema>

export const shipmentLegSchema = z.object({
  legNumber: z.number().int().positive(),
  mode: z.enum(["sea", "air", "road", "rail"]),
  fromLocation: z.string().min(1, "Origin is required"),
  toLocation: z.string().min(1, "Destination is required"),
  carrierId: z.string().optional().or(z.literal("")),
  vehicleRegistration: z.string().optional(),
  driverName: z.string().optional(),
  vesselName: z.string().optional(),
  voyageNumber: z.string().optional(),
  flightNumber: z.string().optional(),
  status: z.enum(["PLANNED", "IN_TRANSIT", "COMPLETE"]),
  etd: z.string().optional().or(z.literal("")),
  eta: z.string().optional().or(z.literal("")),
  atd: z.string().optional().or(z.literal("")),
  ata: z.string().optional().or(z.literal("")),
})

export type ShipmentLegInput = z.infer<typeof shipmentLegSchema>

export const shipmentSchema = z.object({
  poId: z.string().optional().or(z.literal("")),
  carrierId: z.string().optional().or(z.literal("")),
  freightForwarderId: z.string().optional().or(z.literal("")),
  mode: z.enum(["sea", "air", "road", "rail"]),
  shipmentType: z.enum(SHIPMENT_TYPES).optional().or(z.literal("")),
  priority: z.enum(["NORMAL", "URGENT"]),
  customerName: z.string().optional(),
  bookingReference: z.string().optional(),
  incoterm: z.enum(INCOTERMS).optional().or(z.literal("")),
  incotermLocation: z.string().optional(),
  originPort: z.string().min(1, "Origin is required"),
  destPort: z.string().min(1, "Destination is required"),
  etd: z.string().optional().or(z.literal("")),
  eta: z.string().optional().or(z.literal("")),
  trackingRef: z.string().optional(),

  originCountry: z.string().optional(),
  originCity: z.string().optional(),
  originFacility: z.string().optional(),
  originAddress: z.string().optional(),
  originLat: z.number().optional(),
  originLng: z.number().optional(),
  destCountry: z.string().optional(),
  destCity: z.string().optional(),
  destFacility: z.string().optional(),
  destAddress: z.string().optional(),
  destLat: z.number().optional(),
  destLng: z.number().optional(),

  customsDeclarationNumber: z.string().optional(),
  customsRegime: z.enum(CUSTOMS_REGIMES).optional().or(z.literal("")),
  customsStatus: z.enum(CUSTOMS_STATUSES).optional().or(z.literal("")),
  customsOffice: z.string().optional(),
  customsProcedureCode: z.string().optional(),
  customsReleaseNumber: z.string().optional(),
  customsBroker: z.string().optional(),
  customsClearanceDate: z.string().optional().or(z.literal("")),
  masterBlNumber: z.string().optional(),
  houseBlNumber: z.string().optional(),
  exchangeRate: z.number().positive().optional(),
  dutiesAmount: z.number().nonnegative().optional(),
  taxesAmount: z.number().nonnegative().optional(),

  containers: z.array(containerSchema),
  cargoLines: z.array(shipmentCargoLineSchema),
})

export type ShipmentInput = z.infer<typeof shipmentSchema>

/** Partial update for shipment-progress fields — separate from shipmentSchema (the create form) since these get updated incrementally, not all at once. */
export const shipmentUpdateSchema = z.object({
  carrierId: z.string().nullable().optional(),
  freightForwarderId: z.string().nullable().optional(),
  shipmentType: z.enum(SHIPMENT_TYPES).nullable().optional(),
  priority: z.enum(["NORMAL", "URGENT"]).optional(),
  customerName: z.string().nullable().optional(),
  bookingReference: z.string().nullable().optional(),
  incoterm: z.enum(INCOTERMS).nullable().optional(),
  incotermLocation: z.string().nullable().optional(),
  customsDeclarationNumber: z.string().nullable().optional(),
  customsRegime: z.enum(CUSTOMS_REGIMES).nullable().optional(),
  customsStatus: z.enum(CUSTOMS_STATUSES).nullable().optional(),
  customsOffice: z.string().nullable().optional(),
  customsProcedureCode: z.string().nullable().optional(),
  customsReleaseNumber: z.string().nullable().optional(),
  customsBroker: z.string().nullable().optional(),
  customsClearanceDate: z.string().nullable().optional(),
  masterBlNumber: z.string().nullable().optional(),
  houseBlNumber: z.string().nullable().optional(),
  exchangeRate: z.number().positive().nullable().optional(),
  dutiesAmount: z.number().nonnegative().nullable().optional(),
  taxesAmount: z.number().nonnegative().nullable().optional(),
})

export type ShipmentUpdateInput = z.infer<typeof shipmentUpdateSchema>

export const CARRIER_TYPES = [
  "ROAD",
  "AIR",
  "OCEAN",
  "RAIL",
  "COURIER",
  "FREIGHT_FORWARDER",
  "THIRD_PARTY_LOGISTICS",
  "CUSTOMS_AGENT",
] as const

export const carrierContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  title: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  isPrimary: z.boolean(),
  isEmergency: z.boolean(),
})

export type CarrierContactInput = z.infer<typeof carrierContactSchema>

export const carrierSchema = z.object({
  // Basic profile
  name: z.string().min(2, "Legal name is required"),
  tradingName: z.string().optional(),
  carrierType: z.enum(CARRIER_TYPES).optional().or(z.literal("")),
  scacCode: z.string().optional(),
  taxId: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "BLOCKED"]),

  // Contact
  contactName: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal("")),
  contactPhone: z.string().optional(),
  website: z.string().url().optional().or(z.literal("")),
  emergencyPhone: z.string().optional(),

  // Address & location
  country: z.string().optional(),
  city: z.string().optional(),
  physicalAddress: z.string().optional(),
  postalAddress: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  operatingRegions: z.array(z.string()),

  // Capabilities & fleet
  transportModes: z.array(z.string()),
  vehicleTypes: z.array(z.string()),
  numberOfVehicles: z.number().int().nonnegative().optional(),
  maxCapacityTonnes: z.number().nonnegative().optional(),
  cargoTypesAccepted: z.array(z.string()),
  dangerousGoods: z.boolean(),
  refrigerated: z.boolean(),
  oversizedCargo: z.boolean(),
  crossBorder: z.boolean(),
  gpsTrackingCapability: z.boolean(),

  // Commercial & financial
  defaultCurrency: z.string().optional(),
  paymentTerms: z.string().optional(),
  creditTerms: z.string().optional(),
  bankName: z.string().optional(),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),

  contacts: z.array(carrierContactSchema),
})

export type CarrierInput = z.infer<typeof carrierSchema>

export const carrierDocumentSchema = z.object({
  type: z.enum([
    "registration_certificate",
    "transport_license",
    "insurance_certificate",
    "tax_certificate",
    "operating_permit",
    "driver_license",
    "vehicle_insurance",
    "other",
  ]),
  documentNumber: z.string().optional(),
  issueDate: z.string().optional().or(z.literal("")),
  expiryDate: z.string().optional().or(z.literal("")),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
})

export type CarrierDocumentInput = z.infer<typeof carrierDocumentSchema>

export const carrierRateSchema = z.object({
  originLocation: z.string().min(1, "Origin is required"),
  destLocation: z.string().min(1, "Destination is required"),
  vehicleType: z.string().optional(),
  rate: z.number().nonnegative(),
  currency: z.string(),
})

export type CarrierRateInput = z.infer<typeof carrierRateSchema>

export const inviteCarrierUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email(),
})

export type InviteCarrierUserInput = z.infer<typeof inviteCarrierUserSchema>

export const INTEGRATION_PROVIDERS = ["ASYCUDA_WORLD", "UGANDA_SINGLE_WINDOW", "OTHER"] as const

/** Config for a not-yet-connected external customs/trade system — see IntegrationSettings in schema.prisma. */
export const integrationSettingsSchema = z.object({
  provider: z.enum(INTEGRATION_PROVIDERS),
  label: z.string().optional(),
  apiEndpoint: z.string().optional(),
  apiKey: z.string().optional(),
  enabled: z.boolean(),
  notes: z.string().optional(),
})

export type IntegrationSettingsInput = z.infer<typeof integrationSettingsSchema>

export const hsCodeSchema = z.object({
  code: z
    .string()
    .min(1, "HS code is required")
    .refine((v) => isValidHsCodeFormat(v), { message: HS_CODE_FORMAT_MESSAGE }),
  description: z.string().min(1, "Description is required"),
  dutyRatePercent: z.number().nonnegative().optional(),
  vatRatePercent: z.number().nonnegative().optional(),
  exciseRatePercent: z.number().nonnegative().optional(),
  requiredPermits: z.string().optional(),
  importRestrictions: z.string().optional(),
})

export type HsCodeInput = z.infer<typeof hsCodeSchema>

export const TRADE_PERMIT_TYPES = [
  "IMPORT_PERMIT",
  "EXPORT_PERMIT",
  "PHYTOSANITARY_CERTIFICATE",
  "INSPECTION_PERMIT",
  "OTHER",
] as const

export const tradePermitSchema = z.object({
  type: z.enum(TRADE_PERMIT_TYPES),
  permitNumber: z.string().optional(),
  issuingAuthority: z.string().optional(),
  issueDate: z.string().optional().or(z.literal("")),
  expiryDate: z.string().optional().or(z.literal("")),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
  notes: z.string().optional(),
  productId: z.string().optional().or(z.literal("")),
  shipmentId: z.string().optional().or(z.literal("")),
})

export type TradePermitInput = z.infer<typeof tradePermitSchema>

export const PORT_EVENT_TYPES = [
  "ARRIVAL",
  "BERTHING",
  "GATE_IN",
  "GATE_OUT",
  "INSPECTION_BAY",
  "CUSTOMS_HOLD",
  "EXIT",
] as const

export const portOperationEventSchema = z.object({
  eventType: z.enum(PORT_EVENT_TYPES),
  location: z.string().optional(),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
})

export type PortOperationEventInput = z.infer<typeof portOperationEventSchema>

export const freightCostSchema = z.object({
  type: z.enum([
    "freight",
    "fuel_surcharge",
    "insurance",
    "duty",
    "tax",
    "port_charges",
    "handling",
    "storage",
    "demurrage",
    "detention",
    "last_mile",
    "other",
  ]),
  amount: z.number().nonnegative(),
  currency: z.string(),
})

export type FreightCostInput = z.infer<typeof freightCostSchema>

export const customsDocumentSchema = z.object({
  type: z.enum([
    "certificate_of_origin",
    "commercial_invoice",
    "customs_declaration",
    "packing_list",
    "bill_of_lading",
    "airway_bill",
    "insurance_certificate",
    "delivery_note",
    "proof_of_delivery",
    "import_permit",
    "export_permit",
    "inspection_certificate",
    "duty_receipt",
  ]),
  fileUrl: z.string().min(1),
  fileName: z.string().min(1),
})

export type CustomsDocumentInput = z.infer<typeof customsDocumentSchema>
