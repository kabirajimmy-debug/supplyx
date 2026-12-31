import { z } from "zod"

export const WAREHOUSE_TYPES = [
  "DISTRIBUTION_CENTER",
  "FULFILLMENT_CENTER",
  "MANUFACTURING_WAREHOUSE",
  "RAW_MATERIALS_WAREHOUSE",
  "FINISHED_GOODS_WAREHOUSE",
  "COLD_STORAGE",
  "BONDED_WAREHOUSE",
  "TRANSIT_WAREHOUSE",
  "CROSS_DOCKING_FACILITY",
  "THIRD_PARTY_LOGISTICS",
  "PORT_WAREHOUSE",
  "AIRPORT_CARGO_WAREHOUSE",
] as const

export const WAREHOUSE_STATUSES = ["ACTIVE", "INACTIVE", "UNDER_MAINTENANCE", "CLOSED"] as const

export const STORAGE_CAPABILITIES = [
  "GENERAL_STORAGE",
  "TEMPERATURE_CONTROLLED",
  "COLD_STORAGE",
  "FROZEN_STORAGE",
  "HAZARDOUS_MATERIALS",
  "HIGH_VALUE_GOODS",
  "BULK_STORAGE",
  "CONTAINER_STORAGE",
] as const

export const TRANSPORT_ACCESS_TYPES = ["TRUCK_ACCESS", "CONTAINER_ACCESS", "RAIL_ACCESS", "PORT_ACCESS", "AIRPORT_ACCESS"] as const

export const WAREHOUSE_VEHICLE_ACCESS_TYPES = [
  "MOTORCYCLE",
  "VAN",
  "SMALL_TRUCK",
  "HEAVY_TRUCK",
  "CONTAINER_TRUCK",
  "LOWBED",
  "FLATBED",
] as const

export const LOADING_EQUIPMENT_TYPES = ["FORKLIFT", "CRANE", "LOADING_DOCK", "PALLET_JACK", "CONVEYOR"] as const

export const SECURITY_FEATURES = ["CCTV", "SECURITY_24_7", "ACCESS_CONTROL", "FIRE_PROTECTION", "INSURANCE"] as const

export const REORDER_METHODS = ["MANUAL", "REORDER_POINT", "DEMAND_FORECAST", "AI_RECOMMENDED"] as const

export const warehouseContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  title: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  isPrimary: z.boolean().optional(),
  isEmergency: z.boolean().optional(),
})

export const warehouseSchema = z.object({
  name: z.string().min(2, "Name is required"),
  warehouseCode: z.string().optional(),
  type: z.enum(WAREHOUSE_TYPES).optional(),
  description: z.string().optional(),
  status: z.enum(WAREHOUSE_STATUSES).optional(),

  address: z.string().optional(),
  addressLine2: z.string().optional(),
  country: z.string().optional(),
  stateProvince: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  timezone: z.string().optional(),

  totalCapacity: z.number().nonnegative().optional(),
  capacityUnit: z.string().optional(),
  floorAreaSqm: z.number().nonnegative().optional(),
  maxWeightCapacityTonnes: z.number().nonnegative().optional(),
  loadingDocks: z.number().int().nonnegative().optional(),
  storageLocations: z.number().int().nonnegative().optional(),
  storageCapabilities: z.array(z.enum(STORAGE_CAPABILITIES)).optional(),

  is24x7: z.boolean().optional(),
  operatingHoursNote: z.string().optional(),
  receivingHours: z.string().optional(),
  dispatchHours: z.string().optional(),
  appointmentRequired: z.boolean().optional(),

  transportAccess: z.array(z.enum(TRANSPORT_ACCESS_TYPES)).optional(),
  vehicleAccess: z.array(z.enum(WAREHOUSE_VEHICLE_ACCESS_TYPES)).optional(),
  loadingEquipment: z.array(z.enum(LOADING_EQUIPMENT_TYPES)).optional(),

  isBonded: z.boolean().optional(),
  isCustomsControlled: z.boolean().optional(),
  isFreeTradeZone: z.boolean().optional(),
  customsRegistrationNumber: z.string().optional(),
  bondLicenseNumber: z.string().optional(),
  nearestPort: z.string().optional(),
  nearestAirport: z.string().optional(),
  nearestBorderCrossing: z.string().optional(),

  certifications: z.array(z.string()).optional(),
  securityFeatures: z.array(z.enum(SECURITY_FEATURES)).optional(),

  allowNegativeInventory: z.boolean().optional(),
  enableBinLocations: z.boolean().optional(),
  enableBatchTracking: z.boolean().optional(),
  enableSerialTracking: z.boolean().optional(),
  enableExpiryTracking: z.boolean().optional(),
  enableCycleCounting: z.boolean().optional(),
  defaultReorderMethod: z.enum(REORDER_METHODS).optional(),

  contacts: z.array(warehouseContactSchema).optional(),
})

export type WarehouseInput = z.infer<typeof warehouseSchema>
export type WarehouseContactInput = z.infer<typeof warehouseContactSchema>

export const inventoryAdjustmentSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  type: z.enum(["RECEIPT", "ADJUSTMENT", "DAMAGE", "RETURN"]),
  qty: z.number().refine((v) => v !== 0, "Qty must not be zero"),
  notes: z.string().optional(),
})

export type InventoryAdjustmentInput = z.infer<typeof inventoryAdjustmentSchema>

export const stockReservationSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  qty: z.number().positive(),
  reason: z.string().optional(),
})

export type StockReservationInput = z.infer<typeof stockReservationSchema>

export const inventoryTransferSchema = z.object({
  productId: z.string().min(1),
  fromWarehouseId: z.string().min(1),
  toWarehouseId: z.string().min(1),
  qty: z.number().positive(),
  notes: z.string().optional(),
})

export type InventoryTransferInput = z.infer<typeof inventoryTransferSchema>

export const stockCountLineSchema = z.object({
  productId: z.string(),
  countedQty: z.number().nonnegative(),
})

export const stockCountCompleteSchema = z.object({
  lines: z.array(stockCountLineSchema),
})
