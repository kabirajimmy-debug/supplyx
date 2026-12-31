import { z } from "zod"

export const checkpointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  note: z.string().optional(),
})

export type CheckpointInput = z.infer<typeof checkpointSchema>

export const proofOfDeliverySchema = z.object({
  signatureDataUrl: z.string().min(1, "A signature is required."),
  signedByName: z.string().optional(),
  photoUrl: z.string().optional(),
  gpsLat: z.number().min(-90).max(90).optional(),
  gpsLng: z.number().min(-180).max(180).optional(),
  quantityDelivered: z.string().optional(),
  damageNotes: z.string().optional(),
})

export type ProofOfDeliveryInput = z.infer<typeof proofOfDeliverySchema>
