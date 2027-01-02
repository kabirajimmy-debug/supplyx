import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { invalidateTag } from "@/lib/cache"
import { logAudit } from "@/lib/audit"
import { demandForecast } from "@/lib/forecast"

export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  return NextResponse.json(await demandForecast(orgId))
})

const applySchema = z.object({ items: z.array(z.object({ productId: z.string(), reorderPoint: z.number().int().min(0), safetyStock: z.number().int().min(0) })).min(1).max(2000) })

/** Apply suggested reorder points and safety stock; the existing reorder check then drafts requisitions from them. */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const { items } = applySchema.parse(await request.json())
  const db = tenantDb(orgId)
  for (const i of items) await db.product.updateMany({ where: { id: i.productId }, data: { reorderPoint: i.reorderPoint, safetyStock: i.safetyStock } })
  await logAudit({ orgId, userId: user.id, action: "apply_forecast", entityType: "Product", entityId: items.length === 1 ? items[0].productId : "bulk", after: { items } })
  await invalidateTag(orgId, "products")
  return NextResponse.json({ updated: items.length })
})
