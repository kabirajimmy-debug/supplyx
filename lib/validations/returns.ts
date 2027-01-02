import { z } from "zod"

export const customerReturnSchema = z.object({
  warehouseId: z.string().optional().nullable(),
  reason: z.string().trim().min(2, "Give a reason").max(300),
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(z.object({ salesOrderLineId: z.string(), qty: z.coerce.number().min(0), condition: z.enum(["RESALEABLE", "DAMAGED"]), lotNumber: z.string().trim().max(60).optional().nullable() })).min(1),
})
export type CustomerReturnFormInput = z.infer<typeof customerReturnSchema>

export const supplierReturnSchema = z.object({
  warehouseId: z.string().min(1, "Choose the warehouse the goods leave from"),
  reason: z.string().trim().min(2, "Give a reason").max(300),
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(z.object({ poLineId: z.string(), qty: z.coerce.number().min(0), fromStatus: z.enum(["REJECTED", "AVAILABLE"]), lotNumber: z.string().trim().max(60).optional().nullable() })).min(1),
})
export type SupplierReturnFormInput = z.infer<typeof supplierReturnSchema>

export const customerReturnActionSchema = z.object({ action: z.enum(["receive", "credit", "cancel"]) })
export const supplierReturnActionSchema = z.object({
  action: z.enum(["ship", "credited", "cancel"]),
  carrierName: z.string().trim().max(120).optional().nullable(),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
  creditReference: z.string().trim().max(120).optional().nullable(),
})
