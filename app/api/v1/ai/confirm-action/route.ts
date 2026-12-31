import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, requireAiEntitlement, withApiErrors } from "@/lib/api-auth"
import { requisitionSchema } from "@/lib/validations/procurement"
import { marketplaceListingSchema } from "@/lib/validations/trading-community"
import { createRequisition } from "@/lib/requisitions"
import { advanceShipmentMilestone } from "@/lib/shipments"
import { publishMarketplaceListing, TradingCommunityError } from "@/lib/trading-community"
import { logAiSuggestion } from "@/lib/ai/log"

/**
 * Executes an AI-proposed action — but only after the human has clicked
 * Confirm in the chat UI. This is the one place a chat "propose*" tool's
 * output is ever actually acted on, and it never trusts that output as-is:
 * the payload is re-validated against the same Zod schema the manual form
 * uses, and it's written through the exact same lib/*.ts function the
 * manual API route calls — same tenant scoping (via the real session's
 * orgId, never anything client-supplied), same audit trail.
 */
const bodySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("createRequisition"), payload: requisitionSchema }),
  z.object({ type: z.literal("advanceShipment"), payload: z.object({ shipmentId: z.string().min(1) }) }),
  z.object({ type: z.literal("publishListing"), payload: marketplaceListingSchema }),
])

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  const body = bodySchema.parse(await request.json())

  if (body.type === "createRequisition") {
    const requisition = await createRequisition(orgId, user.id, body.payload)
    await logAiSuggestion({
      orgId,
      userId: user.id,
      type: "proposed_action",
      entityType: "Requisition",
      entityId: requisition.id,
      input: body.payload,
      accepted: true,
    })
    return NextResponse.json({ type: "createRequisition", result: requisition })
  }

  if (body.type === "publishListing") {
    requireAiEntitlement(org) // this propose tool only exists via SupplyX AI chat, unlike the other two which mirror plain manual actions
    try {
      const listing = await publishMarketplaceListing(orgId, user.id, body.payload)
      await logAiSuggestion({
        orgId,
        userId: user.id,
        type: "proposed_action",
        entityType: "MarketplaceListing",
        entityId: listing.id,
        input: body.payload,
        accepted: true,
      })
      return NextResponse.json({ type: "publishListing", result: listing })
    } catch (error) {
      if (error instanceof TradingCommunityError) return NextResponse.json({ error: error.message }, { status: error.status })
      throw error
    }
  }

  try {
    const shipment = await advanceShipmentMilestone(orgId, user.id, body.payload.shipmentId)
    await logAiSuggestion({
      orgId,
      userId: user.id,
      type: "proposed_action",
      entityType: "Shipment",
      entityId: body.payload.shipmentId,
      input: body.payload,
      accepted: true,
    })
    return NextResponse.json({ type: "advanceShipment", result: shipment })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't advance shipment"
    const status = message === "Shipment not found" ? 404 : 400
    return NextResponse.json({ error: message }, { status })
  }
})
