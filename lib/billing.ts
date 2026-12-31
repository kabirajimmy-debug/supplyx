import { randomUUID } from "crypto"
import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { getStripeClient } from "@/lib/stripe"

const METER_EVENT_NAMES: Record<string, string> = {
  po_created: "po_created",
  shipment_created: "shipment_created",
}

/**
 * Records a billable usage event locally (always) and reports it to Stripe's
 * meter events API (only if Stripe is configured and the org has a Stripe
 * customer). Called from PO/Shipment creation — never blocks or fails the
 * calling request if Stripe reporting fails, since billing must not be able
 * to break core procurement/logistics flows.
 */
export async function emitUsageEvent(orgId: string, eventType: "po_created" | "shipment_created", entityId: string) {
  const db = tenantDb(orgId)
  let stripeMeterEventId: string | null = null

  const stripe = getStripeClient()
  if (stripe) {
    try {
      const org = await prisma.organization.findUnique({ where: { id: orgId } })
      // Organizations that pay on OPSVision are never charged through Stripe here.
      if (org?.stripeCustomerId && !org.opsTenantId) {
        const identifier = randomUUID()
        await stripe.billing.meterEvents.create({
          event_name: METER_EVENT_NAMES[eventType],
          payload: { stripe_customer_id: org.stripeCustomerId, value: "1" },
          identifier,
        })
        stripeMeterEventId = identifier
      }
    } catch (error) {
      console.error("Failed to report usage event to Stripe:", error)
    }
  }

  // tenantDb() also stamps orgId at runtime; passed explicitly to satisfy
  // the static Prisma input type (see lib/audit.ts for the same pattern).
  await db.usageEvent.create({ data: { orgId, eventType, entityId, stripeMeterEventId } })
}
