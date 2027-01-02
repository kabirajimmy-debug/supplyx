import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { customerPrices } from "@/lib/price-lists"

/** The customer's price list prices (for pre-filling order and invoice lines). */
export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const customerId = request.nextUrl.searchParams.get("customerId")
  if (!customerId) return NextResponse.json({ priceList: null })
  return NextResponse.json({ priceList: await customerPrices(orgId, customerId) })
})
