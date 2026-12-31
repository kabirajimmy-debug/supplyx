import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { computeProductionOrderCost, ManufacturingError } from "@/lib/manufacturing"

type Params = { params: Promise<{ id: string }> }

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId } = await requireApiSession()
  const { id } = await params

  try {
    const cost = await computeProductionOrderCost(orgId, id)
    return NextResponse.json(cost)
  } catch (error) {
    if (error instanceof ManufacturingError) {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }
    throw error
  }
})
