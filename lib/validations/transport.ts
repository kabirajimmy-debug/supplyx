import { z } from "zod"

export const SHIPMENT_TYPES_TRANSPORT = [
  "FTL",
  "LTL",
  "CONTAINER",
  "AIR",
  "RAIL",
  "SEA",
  "COURIER",
  "PROJECT_CARGO",
] as const

export const TRANSPORT_VEHICLE_TYPES = [
  "PICKUP_TRUCK",
  "SMALL_TRUCK",
  "BOX_TRUCK",
  "FLATBED",
  "LOWBED",
  "TIPPER",
  "REFRIGERATED_TRUCK",
  "CONTAINER_TRUCK",
  "TANKER",
  "MOTORCYCLE",
  "VAN",
  "AIR_CARGO",
  "SEA_FREIGHT",
  "ANY_SUITABLE",
] as const

export const PRICING_MODES = ["REQUEST_QUOTES", "FIXED_PRICE", "NEGOTIABLE"] as const

export const TRANSPORT_JOB_DOCUMENT_TYPES = [
  "commercial_invoice",
  "packing_list",
  "bill_of_lading",
  "purchase_order",
  "customs_documents",
  "certificate_of_origin",
  "insurance_documents",
  "cargo_photo",
  "other",
] as const

export const transportJobSchema = z.object({
  cargoDescription: z.string().min(1, "Please describe the cargo."),
  cargoCategory: z.string().optional(),
  shipmentType: z.enum(SHIPMENT_TYPES_TRANSPORT).optional(),
  weightTonnes: z.number().positive().optional(),
  numberOfPackages: z.number().int().nonnegative().optional(),
  dimensions: z.string().optional(),
  volumeCbm: z.number().nonnegative().optional(),
  dangerousGoods: z.boolean().optional(),
  cargoValue: z.number().nonnegative().optional(),
  cargoValueCurrency: z.string().optional(),

  originLocation: z.string().min(1, "Please enter an origin."),
  originCountry: z.string().optional(),
  originCity: z.string().optional(),
  originArea: z.string().optional(),
  originAddress: z.string().optional(),
  originContactName: z.string().optional(),
  originContactPhone: z.string().optional(),
  pickupDate: z.string().optional().or(z.literal("")),
  pickupWindow: z.string().optional(),

  destLocation: z.string().min(1, "Please enter a destination."),
  destCountry: z.string().optional(),
  destCity: z.string().optional(),
  destArea: z.string().optional(),
  destAddress: z.string().optional(),
  destContactName: z.string().optional(),
  destContactPhone: z.string().optional(),
  deliveryDate: z.string().optional().or(z.literal("")),
  deliveryWindow: z.string().optional(),

  vehicleType: z.enum(TRANSPORT_VEHICLE_TYPES).optional(),
  vehicleCapacityTonnes: z.number().nonnegative().optional(),
  numberOfVehiclesRequired: z.number().int().positive().optional(),
  refrigerationRequired: z.boolean().optional(),
  temperatureRangeC: z.string().optional(),
  liftGateRequired: z.boolean().optional(),
  craneRequired: z.boolean().optional(),
  specialHandlingRequired: z.boolean().optional(),
  escortRequired: z.boolean().optional(),
  insuranceRequired: z.boolean().optional(),

  pricingMode: z.enum(PRICING_MODES).optional(),
  currency: z.string().optional(),
  budgetAmount: z.number().nonnegative().optional(),
  priceNegotiable: z.boolean().optional(),
  specialInstructions: z.string().optional(),

  requiredByDate: z.string().optional().or(z.literal("")),
  shipmentId: z.string().optional().or(z.literal("")),
})

export type TransportJobInput = z.infer<typeof transportJobSchema>

export const transportQuoteSchema = z.object({
  price: z.number().nonnegative(),
  currency: z.string(),
  etaDays: z.number().int().positive().optional(),
  notes: z.string().optional(),
})

export type TransportQuoteInput = z.infer<typeof transportQuoteSchema>

export const transportJobDocumentSchema = z.object({
  type: z.enum(TRANSPORT_JOB_DOCUMENT_TYPES),
  fileUrl: z.string().min(1),
  fileName: z.string().min(1),
})

export type TransportJobDocumentInput = z.infer<typeof transportJobDocumentSchema>

export const publicTransportQuoteSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal("")),
  vehicleType: z.enum(TRANSPORT_VEHICLE_TYPES).optional(),
  price: z.number().nonnegative(),
  currency: z.string().default("USD"),
  etaDays: z.number().int().positive().optional(),
  notes: z.string().optional(),
})

export type PublicTransportQuoteInput = z.infer<typeof publicTransportQuoteSchema>
