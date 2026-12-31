import { NextRequest, NextResponse } from "next/server"
import { getStripeClient } from "@/lib/stripe"
import { prisma } from "@/lib/prisma"

/**
 * Stripe webhook for invoice/payment lifecycle events. Not wrapped in
 * requireApiSession — Stripe calls this directly, authenticated by its own
 * signature (STRIPE_WEBHOOK_SECRET), not a user session.
 */
export async function POST(request: NextRequest) {
  const stripe = getStripeClient()
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: "Stripe isn't configured" }, { status: 503 })
  }

  const signature = request.headers.get("stripe-signature")
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 })
  }

  const rawBody = await request.text()
  let event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error)
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  switch (event.type) {
    case "invoice.paid": {
      const invoice = event.data.object as { customer: string }
      await prisma.organization.updateMany({
        where: { stripeCustomerId: invoice.customer },
        data: { billingStatus: "active" },
      })
      break
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object as { customer: string }
      await prisma.organization.updateMany({
        where: { stripeCustomerId: invoice.customer },
        data: { billingStatus: "past_due" },
      })
      break
    }
    default:
      break
  }

  return NextResponse.json({ received: true })
}
