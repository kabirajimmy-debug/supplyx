import { z } from "zod"

export const bomComponentSchema = z.object({
  componentProductId: z.string().min(1),
  qtyPer: z.number().positive(),
  uom: z.string(),
})

export const bomByProductSchema = z.object({
  productId: z.string().min(1),
  qtyPer: z.number().positive(),
  description: z.string().optional(),
})

export const bomSchema = z.object({
  productId: z.string().min(1, "Finished product is required"),
  version: z.string(),
  components: z.array(bomComponentSchema).min(1, "Add at least one component"),
  byProducts: z.array(bomByProductSchema).optional(),
})

export type BomInput = z.infer<typeof bomSchema>

export const workCenterSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  laborRatePerHour: z.number().nonnegative().optional(),
  machineRatePerHour: z.number().nonnegative().optional(),
})

export type WorkCenterInput = z.infer<typeof workCenterSchema>

export const routingStepSchema = z.object({
  stepOrder: z.number().int().positive(),
  workCenterId: z.string().min(1),
  description: z.string().optional(),
  standardMinutes: z.number().int().nonnegative().optional(),
})

export const routingSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  name: z.string().min(1, "Name is required"),
  steps: z.array(routingStepSchema).min(1, "Add at least one step"),
})

export type RoutingInput = z.infer<typeof routingSchema>

export const PRODUCTION_TYPES = ["STANDARD", "MAKE_TO_ORDER", "REWORK", "PROTOTYPE"] as const
export const PRODUCTION_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const
export const SCHEDULING_MODES = ["FORWARD", "BACKWARD", "MANUAL"] as const
export const MATERIAL_RESERVATION_MODES = ["AUTOMATIC", "MANUAL", "NOT_YET"] as const

export const productionOrderSchema = z.object({
  productId: z.string().min(1),
  bomId: z.string().min(1),
  routingId: z.string().optional(),
  warehouseId: z.string().min(1),
  finishedGoodsWarehouseId: z.string().optional(),
  qty: z.number().positive(),
  productionType: z.enum(PRODUCTION_TYPES).optional(),
  priority: z.enum(PRODUCTION_PRIORITIES).optional(),
  schedulingMode: z.enum(SCHEDULING_MODES).optional(),
  materialReservationMode: z.enum(MATERIAL_RESERVATION_MODES).optional(),
  plannedStartDate: z.string().optional().or(z.literal("")),
  plannedCompletionDate: z.string().optional().or(z.literal("")),
  customerDeliveryDate: z.string().optional().or(z.literal("")),
})

export type ProductionOrderInput = z.infer<typeof productionOrderSchema>

export const materialIssueDetailSchema = z.object({
  componentProductId: z.string().min(1),
  qtyIssued: z.number().nonnegative(),
  lotNumber: z.string().optional(),
  batchNumber: z.string().optional(),
  serialNumber: z.string().optional(),
  scrapQty: z.number().nonnegative().optional(),
  scrapReason: z.string().optional(),
})

export const issueMaterialsSchema = z.object({
  lines: z.array(materialIssueDetailSchema).optional(),
})

export type IssueMaterialsInput = z.infer<typeof issueMaterialsSchema>

export const completeProductionOrderSchema = z.object({
  scrapQty: z.number().nonnegative(),
  finishedGoodsBatchNumber: z.string().optional(),
  finishedGoodsLotNumber: z.string().optional(),
  serialNumberRangeStart: z.string().optional(),
  serialNumberRangeEnd: z.string().optional(),
  manufacturingDate: z.string().optional().or(z.literal("")),
  expiryDate: z.string().optional().or(z.literal("")),
})

export type CompleteProductionOrderInput = z.infer<typeof completeProductionOrderSchema>

export const QUALITY_STATUSES = ["PENDING", "PASS", "FAIL"] as const

export const completeOperationSchema = z.object({
  actualMinutes: z.number().int().nonnegative().optional(),
  setupMinutes: z.number().int().nonnegative().optional(),
  downtimeMinutes: z.number().int().nonnegative().optional(),
  qualityStatus: z.enum(QUALITY_STATUSES).optional(),
  qualityNotes: z.string().optional(),
})

export type CompleteOperationInput = z.infer<typeof completeOperationSchema>
