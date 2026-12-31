/**
 * Carrier/tracking provider abstraction. Live carrier APIs (Maersk, DHL,
 * FedEx, etc.) are out of scope for V1 — this interface is the extension
 * point: implement it against a real carrier's tracking API later and swap
 * it in via `getCarrierProvider()` without touching any calling code.
 */
export const SHIPMENT_STATUS_PIPELINE = [
  "PLANNED",
  "BOOKED",
  "PICKUP",
  "AT_ORIGIN",
  "IN_TRANSIT",
  "AT_PORT",
  "CUSTOMS",
  "RELEASED",
  "IN_TRANSIT_INLAND",
  "DELIVERED",
] as const

export type ShipmentStatusValue = (typeof SHIPMENT_STATUS_PIPELINE)[number]

export interface CarrierMilestoneUpdate {
  status: ShipmentStatusValue
  location?: string
  note?: string
}

export interface CarrierProvider {
  name: string
  /** Returns the next milestone update, or null if the shipment is already at its final stage. */
  nextMilestone(currentStatus: ShipmentStatusValue, context: { originPort: string; destPort: string }): CarrierMilestoneUpdate | null
}

const MOCK_LOCATIONS: Partial<Record<ShipmentStatusValue, (ctx: { originPort: string; destPort: string }) => string>> = {
  BOOKED: (ctx) => ctx.originPort,
  PICKUP: (ctx) => ctx.originPort,
  AT_ORIGIN: (ctx) => `${ctx.originPort} port terminal`,
  IN_TRANSIT: () => "In transit",
  AT_PORT: (ctx) => `${ctx.destPort} port terminal`,
  CUSTOMS: (ctx) => `${ctx.destPort} customs`,
  RELEASED: (ctx) => `${ctx.destPort} port terminal`,
  IN_TRANSIT_INLAND: (ctx) => `En route to final destination near ${ctx.destPort}`,
  DELIVERED: (ctx) => ctx.destPort,
}

/**
 * Deterministic mock provider: always advances one stage in the pipeline.
 * A real provider would instead poll (or receive a webhook from) the actual
 * carrier and might skip stages, stall, or report exceptions/delays.
 */
export class MockCarrierProvider implements CarrierProvider {
  name = "mock"

  nextMilestone(currentStatus: ShipmentStatusValue, context: { originPort: string; destPort: string }): CarrierMilestoneUpdate | null {
    const index = SHIPMENT_STATUS_PIPELINE.indexOf(currentStatus)
    if (index === -1 || index >= SHIPMENT_STATUS_PIPELINE.length - 1) return null

    const status = SHIPMENT_STATUS_PIPELINE[index + 1]
    return {
      status,
      location: MOCK_LOCATIONS[status]?.(context),
      note: "Advanced by mock carrier provider",
    }
  }
}

export function getCarrierProvider(): CarrierProvider {
  return new MockCarrierProvider()
}
