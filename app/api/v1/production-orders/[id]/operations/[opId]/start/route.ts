import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { startOperation, ManufacturingError } from "@/lib/manufacturing"

type Params = { params: Promise<{ id: string; opId: string }> }

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, opId } = await params

  const db = tenantDb(orgId)
  const operation = await db.productionOrderOperation.findFirst({ where: { id: opId, productionOrderId: id } })
  if (!operation) return NextResponse.json({ error: "Operation not found" }, { status: 404 })

  try {
    const updated = await startOperation(orgId, user.id, opId)
    return NextResponse.json(updated)
  } catch (error) {
    if (error instanceof ManufacturingError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    throw error
  }
})
