import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withApiErrors } from "@/lib/api-auth"
import { portalAcknowledge, portalOverview, portalShippingNotice, portalSubmitInvoice } from "@/lib/supplier-portal"

type Params = { params: Promise<{ token: string }> }

/** No requireApiSession(): the supplier's portal token is the authentication. */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { token } = await params
  const overview = await portalOverview(token)
  if (!overview) return NextResponse.json({ error: "This link isn't valid any more. Ask your customer for a new one." }, { status: 404 })
  return NextResponse.json(overview)
})

const text = (max: number) => z.string().trim().max(max).optional().nullable()
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("acknowledge"), poId: z.string(), promisedDeliveryDate: text(10), reference: text(100) }),
  z.object({
    action: z.literal("asn"),
    poId: z.string(),
    reference: text(100),
    shipDate: text(10),
    expectedDate: text(10),
    carrierName: text(120),
    trackingNumber: text(120),
    notes: text(1000),
    lines: z.array(z.object({ poLineId: z.string(), qty: z.coerce.number().min(0) })).min(1).max(500),
  }),
  z.object({
    action: z.literal("invoice"),
    poId: text(40),
    invoiceNumber: z.string().trim().min(1, "Enter your invoice number").max(60),
    invoiceDate: text(10),
    dueDate: text(10),
    amount: z.coerce.number().positive("Enter the invoice total"),
    taxAmount: z.coerce.number().min(0).optional().nullable(),
    currency: z.string().trim().length(3),
    notes: text(1000),
    fileUrl: z.string().url().max(2000).optional().nullable(),
    fileName: text(255),
  }),
])

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { token } = await params
  const body = schema.parse(await request.json())
  if (body.action === "acknowledge") return NextResponse.json(await portalAcknowledge(token, body.poId, body))
  if (body.action === "asn") return NextResponse.json(await portalShippingNotice(token, body.poId, body), { status: 201 })
  return NextResponse.json(await portalSubmitInvoice(token, body), { status: 201 })
})
