import Stripe from "stripe"

// Lazy + optional, same reasoning as lib/cache.ts, lib/email.tsx, lib/storage.ts:
// a missing STRIPE_SECRET_KEY should only disable Stripe-specific behavior
// (usage reporting, invoice history), never crash a route that happens to
// import this module.
export function getStripeClient(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null
  return new Stripe(process.env.STRIPE_SECRET_KEY)
}

export function isStripeConfigured() {
  return !!process.env.STRIPE_SECRET_KEY
}

/** Per-unit prices used only for the *estimated* cost shown on the Billing page — the real charge is whatever the Stripe meter/price is configured to bill. */
export const ESTIMATED_UNIT_PRICE_USD: Record<string, number> = {
  po_created: 0.5,
  shipment_created: 2,
}
