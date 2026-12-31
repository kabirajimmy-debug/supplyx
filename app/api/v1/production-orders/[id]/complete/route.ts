import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { completeProductionOrder, ManufacturingError } from "@/lib/manufacturing"
import { completeProductionOrderSchema } from "@/lib/validations/manufacturing"

type Params = { params: Promise<{ id: string }> }

// Per-operation quality gating exists (see completeOperation() in
// lib/manufacturing.ts — an operation marked qualityInspectionRequired
// cannot be set DONE without a PASS). This endpoint does not additionally
// require every operation to be DONE before completing the order — that's
// a deliberate choice, not an oversight, since some shops complete orders
// with in-progress operations still open (e.g. touch-up work after receipt).
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const body = await request.json()
  const { scrapQty, ...detail } = completeProductionOrderSchema.parse(body)

  try {
    const updated = await completeProductionOrder(orgId, user.id, id, scrapQty, detail)
    return NextResponse.json(updated)
  } catch (error) {
    if (error instanceof ManufacturingError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    throw error
  }
})
