/**
 * One-time setup: creates the two Stripe Billing Meters this app reports
 * usage to (see lib/billing.ts). Run manually after setting STRIPE_SECRET_KEY:
 *
 *   pnpm exec tsx scripts/stripe-setup.ts
 *
 * After running, create a metered Price in the Stripe Dashboard for each
 * meter (Product catalog -> your product -> Add price -> Usage-based),
 * referencing the meter IDs this script prints, and attach them to your
 * subscription/checkout flow. This script does not create prices or
 * subscriptions — those are business decisions (currency, billing interval,
 * tiers) best made in the Dashboard, not hard-coded here.
 */
import "dotenv/config"
import Stripe from "stripe"

async function main() {
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error("STRIPE_SECRET_KEY is not set — add it to .env.local first.")
    process.exit(1)
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

  for (const eventName of ["po_created", "shipment_created"] as const) {
    const existing = await stripe.billing.meters.list({ limit: 100 })
    const found = existing.data.find((m) => m.event_name === eventName)
    if (found) {
      console.log(`Meter for "${eventName}" already exists: ${found.id}`)
      continue
    }

    const meter = await stripe.billing.meters.create({
      display_name: eventName === "po_created" ? "Purchase orders created" : "Shipments created",
      event_name: eventName,
      default_aggregation: { formula: "count" },
      customer_mapping: { type: "by_id", event_payload_key: "stripe_customer_id" },
      value_settings: { event_payload_key: "value" },
    })
    console.log(`Created meter for "${eventName}": ${meter.id}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
