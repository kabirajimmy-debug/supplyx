import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { completeOperation, ManufacturingError } from "@/lib/manufacturing"
import { completeOperationSchema } from "@/lib/validations/manufacturing"

type Params = { params: Promise<{ id: string; opId: string }> }

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id, opId } = await params
  const data = completeOperationSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const operation = await db.productionOrderOperation.findFirst({ where: { id: opId, productionOrderId: id } })
  if (!operation) return NextResponse.json({ error: "Operation not found" }, { status: 404 })

  try {
    const updated = await completeOperation(orgId, user.id, opId, data)
    return NextResponse.json(updated)
  } catch (error) {
    if (error instanceof ManufacturingError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    throw error
  }
})
