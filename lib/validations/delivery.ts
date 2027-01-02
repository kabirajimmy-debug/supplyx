import { z } from "zod"

const opt = z.string().trim().optional()

export const deliverySchema = z.object({
  warehouseId: opt,
  deliveryAddress: opt,
  carrierName: opt,
  vehicleNumber: opt,
  driverName: opt,
  driverPhone: opt,
  trackingNumber: opt,
  notes: opt,
  lines: z
    .array(z.object({ salesOrderLineId: z.string().min(1), qty: z.number().nonnegative(), lotNumber: opt, expiryDate: opt }))
    .min(1, "Add at least one line"),
})
export type DeliveryInput = z.infer<typeof deliverySchema>

export const proofOfDeliverySchema = z.object({
  receivedBy: z.string().trim().min(1, "Who received the goods?"),
  receivedAt: opt,
  notes: opt,
  fileUrl: opt,
  fileName: opt,
})
export type ProofOfDeliveryInput = z.infer<typeof proofOfDeliverySchema>

export const deliveryShipmentSchema = z.object({ mode: z.enum(["road", "sea", "air", "rail"]).default("road") })
