import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { routingSchema } from "@/lib/validations/manufacturing"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const routings = await tenantDb(orgId).routing.findMany({
    orderBy: { name: "asc" },
    include: { product: { select: { name: true, sku: true } }, steps: { include: { workCenter: { select: { name: true } } }, orderBy: { stepOrder: "asc" } } },
  })
  return NextResponse.json({ routings })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const data = routingSchema.parse(await request.json())

  const db = tenantDb(orgId)
  const routing = await db.routing.create({
    data: {
      orgId,
      productId: data.productId,
      name: data.name,
      steps: {
        create: data.steps.map((s) => ({
          stepOrder: s.stepOrder,
          workCenterId: s.workCenterId,
          description: s.description || null,
          standardMinutes: s.standardMinutes,
        })),
      },
    },
    include: { steps: true },
  })

  await logAudit({ orgId, userId: user.id, action: "create", entityType: "Routing", entityId: routing.id, after: routing })
  return NextResponse.json(routing, { status: 201 })
})
